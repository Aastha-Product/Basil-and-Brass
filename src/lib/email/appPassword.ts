import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import type { EmailGateway, IncomingEmail, OutgoingEmail } from './gateway';

/** Env values pasted via Word/Notepad can carry spaces, line breaks or (smart) quotes: strip them. */
const clean = (v: string | undefined) => (v ?? '').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
const isMessageId = (s: string | undefined) => !!s && /^<[^<>\s]+@[^<>\s]+>$/.test(s);

/**
 * Gmail with an app password: sends over SMTP (smtp.gmail.com) and reads replies over IMAP (imap.gmail.com).
 * Unlike an OAuth refresh token for an unpublished Google app, an app password does not expire after 7 days.
 * Message IDs (<...@...>) are the provider IDs, so replies can be threaded with In-Reply-To/References.
 */
export class AppPasswordGateway implements EmailGateway {
  private cfg = {
    address: clean(process.env.GMAIL_ADDRESS).toLowerCase(),
    // Google shows app passwords as four groups of four letters; the spaces are not part of it.
    password: clean(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, ''),
    fromName: process.env.GMAIL_FROM_NAME ?? 'Basil & Brass Events',
  };
  private uids = new Map<string, number>();

  static configured() {
    return !!clean(process.env.GMAIL_APP_PASSWORD);
  }

  address() {
    return this.cfg.address;
  }

  private smtp() {
    return nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: this.cfg.address, pass: this.cfg.password } });
  }

  private imap() {
    return new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, auth: { user: this.cfg.address, pass: this.cfg.password }, logger: false });
  }

  /** For /api/health: non-secret facts only. */
  fingerprint() {
    return { mode: 'app password (SMTP + IMAP)', address: this.cfg.address || 'missing', appPasswordLength: this.cfg.password.length, expected: 16 };
  }

  /** For /api/health: can we sign in to SMTP and IMAP? Returns "ok" or the reason. */
  async check(): Promise<string> {
    if (!this.cfg.address) return 'GMAIL_ADDRESS is not set';
    if (this.cfg.password.length !== 16) return `GMAIL_APP_PASSWORD should be 16 letters (got ${this.cfg.password.length})`;
    try {
      await this.smtp().verify();
    } catch (e) {
      return `smtp sign-in failed: ${e instanceof Error ? e.message.slice(0, 140) : e}`;
    }
    const c = this.imap();
    try {
      await c.connect();
      await c.logout();
      return 'ok';
    } catch (e) {
      return `imap sign-in failed: ${e instanceof Error ? e.message.slice(0, 140) : e}`;
    }
  }

  async send(e: OutgoingEmail) {
    const domain = this.cfg.address.split('@')[1] || 'localhost';
    const messageId = `<${crypto.randomUUID()}@${domain}>`;
    const parent = isMessageId(e.threadWith) ? e.threadWith : undefined;
    await this.smtp().sendMail({
      from: { name: this.cfg.fromName, address: this.cfg.address },
      to: e.to,
      replyTo: e.replyTo,
      subject: e.subject,
      text: e.text,
      html: e.html,
      messageId,
      ...(parent ? { inReplyTo: parent, references: [parent] } : {}),
    });
    // Gmail files mail sent over SMTP in Sent Mail automatically.
    return { providerId: messageId };
  }

  /**
   * New mail in the inbox since `since`: from anyone else, plus "Re:" mail from the desk's own address
   * (only an RSVP when a guest uses that same address; the engine checks the reply tag).
   */
  async listInboundIds(since: Date) {
    const c = this.imap();
    const ids: string[] = [];
    await c.connect();
    try {
      const lock = await c.getMailboxLock('INBOX');
      try {
        const found = await c.search({ since: new Date(since.getTime() - 24 * 3600_000) }, { uid: true });
        const uids = (Array.isArray(found) ? found : []).slice(-150);
        if (uids.length) {
          for await (const m of c.fetch(uids, { envelope: true, internalDate: true }, { uid: true })) {
            const date = m.internalDate ? new Date(m.internalDate) : m.envelope?.date ? new Date(m.envelope.date) : null;
            if (date && date < since) continue;
            const from = (m.envelope?.from?.[0]?.address ?? '').toLowerCase();
            const subject = m.envelope?.subject ?? '';
            if (from === this.cfg.address && !/^re:/i.test(subject.trim())) continue;
            const id = isMessageId(m.envelope?.messageId) ? m.envelope!.messageId! : `<imap-${m.uid}@${this.cfg.address.split('@')[1] ?? 'inbox'}>`;
            this.uids.set(id, m.uid);
            ids.push(id);
          }
        }
      } finally {
        lock.release();
      }
    } finally {
      await c.logout().catch(() => {});
    }
    return ids;
  }

  async getInbound(id: string): Promise<IncomingEmail | null> {
    const c = this.imap();
    await c.connect();
    try {
      const lock = await c.getMailboxLock('INBOX');
      try {
        let uid = this.uids.get(id);
        if (!uid) {
          const hit = await c.search({ header: { 'message-id': id } }, { uid: true });
          uid = Array.isArray(hit) ? hit[0] : undefined;
        }
        if (!uid) return null;
        const m = await c.fetchOne(String(uid), { source: true, internalDate: true }, { uid: true });
        if (!m || !m.source) return null;
        const p = await simpleParser(m.source);
        const addr = (v: unknown) => {
          const list = Array.isArray(v) ? v : v ? [v] : [];
          return list.map((x: { text?: string }) => x?.text ?? '').filter(Boolean).join(', ');
        };
        const hdr = (n: string) => { const v = p.headers.get(n); return typeof v === 'string' ? v : ''; };
        return {
          providerId: id,
          from: addr(p.from),
          to: [addr(p.to), hdr('delivered-to'), hdr('x-original-to')].filter(Boolean).join(', '),
          subject: p.subject ?? '',
          body: p.text ?? '',
          receivedAt: m.internalDate ? new Date(m.internalDate) : p.date ?? new Date(),
        };
      } finally {
        lock.release();
      }
    } finally {
      await c.logout().catch(() => {});
    }
  }

  /**
   * For the "Check with Gmail" button: Gmail labels of the message with this Message-ID, or null if the
   * mailbox has no such message. Mail sent over SMTP carries the \Sent label, reported here as SENT.
   */
  async messageLabels(id: string): Promise<string[] | null> {
    if (!isMessageId(id)) return null;
    const c = this.imap();
    try {
      await c.connect();
      const lock = await c.getMailboxLock('[Gmail]/All Mail');
      try {
        const hit = await c.search({ header: { 'message-id': id } }, { uid: true });
        const uid = Array.isArray(hit) ? hit[0] : undefined;
        if (!uid) return null;
        const m = await c.fetchOne(String(uid), { labels: true, flags: true }, { uid: true });
        const labels = [...((m && m.labels) || [])].map(String);
        return labels.map((l) => (l === '\\Sent' ? 'SENT' : l === '\\Inbox' ? 'INBOX' : l));
      } finally {
        lock.release();
      }
    } catch {
      return null;
    } finally {
      await c.logout().catch(() => {});
    }
  }
}
