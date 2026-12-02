import type { EmailGateway, IncomingEmail, OutgoingEmail } from './gateway';

const b64url = (s: Buffer | string) => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`);

interface Part { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] }

function textBody(p: Part | undefined): string {
  if (!p) return '';
  if (p.mimeType === 'text/plain' && p.body?.data) return fromB64url(p.body.data);
  for (const c of p.parts ?? []) {
    const t = textBody(c);
    if (t) return t;
  }
  if (p.body?.data && !p.parts) return fromB64url(p.body.data);
  return '';
}

/** Env values pasted via Word/Notepad can carry spaces, line breaks or (smart) quotes: strip them. */
const clean = (v: string | undefined) => (v ?? '').trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();

/** Gmail API over plain fetch with an OAuth refresh token. */
export class GmailGateway implements EmailGateway {
  private token: { value: string; exp: number } | null = null;

  constructor(
    private cfg = {
      clientId: clean(process.env.GMAIL_CLIENT_ID),
      clientSecret: clean(process.env.GMAIL_CLIENT_SECRET),
      refreshToken: clean(process.env.GMAIL_REFRESH_TOKEN),
      address: clean(process.env.GMAIL_ADDRESS).toLowerCase(),
      fromName: process.env.GMAIL_FROM_NAME ?? 'Basil & Brass Events',
    },
  ) {}

  address() {
    return this.cfg.address;
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.exp > Date.now() + 30_000) return this.token.value;
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.cfg.clientId, client_secret: this.cfg.clientSecret, refresh_token: this.cfg.refreshToken, grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) {
      // Google's error body holds only a code such as "invalid_grant", never a secret.
      const why = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? '';
      throw new Error(`gmail token refresh failed: ${res.status}${why ? ` ${why}` : ''}`);
    }
    const j = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
    return j.access_token;
  }

  /** For /api/health: non-secret fingerprints so a wrong value can be spotted (client ID is public). */
  fingerprint() {
    const tail = (v: string) => (v ? `****${v.slice(-4)} (${v.length} chars)` : 'missing');
    return { clientId: this.cfg.clientId || 'missing', clientSecret: tail(this.cfg.clientSecret), refreshTokenStartsWith1slash: this.cfg.refreshToken.startsWith('1//'), refreshTokenLength: this.cfg.refreshToken.length, address: this.cfg.address || 'missing' };
  }

  /** For /api/health: can we get a Gmail access token? Returns "ok" or the reason. */
  async check(): Promise<string> {
    if (!this.cfg.refreshToken) return 'GMAIL_REFRESH_TOKEN is not set';
    if (!this.cfg.clientId || !this.cfg.clientSecret) return 'GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is not set';
    try {
      await this.accessToken();
      return 'ok';
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  }

  /** Labels of one message in the desk's mailbox (e.g. SENT, INBOX), or null if Gmail has no such message. */
  async messageLabels(id: string): Promise<string[] | null> {
    try {
      const m = (await this.api(`messages/${encodeURIComponent(id)}?format=minimal`)) as { labelIds?: string[] };
      return m.labelIds ?? [];
    } catch {
      return null;
    }
  }

  private async api(path: string, init?: RequestInit) {
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
      ...init,
      headers: { authorization: `Bearer ${await this.accessToken()}`, 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`gmail ${path.split('?')[0]} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.json();
  }

  async send(e: OutgoingEmail) {
    const domain = this.cfg.address.split('@')[1] || 'localhost';
    const messageId = `<${crypto.randomUUID()}@${domain}>`;
    // Threading: reply under an earlier message so mail clients keep one conversation.
    let thread: { threadId?: string; inReplyTo?: string; references?: string } = {};
    if (e.threadWith) {
      try {
        const m = (await this.api(`messages/${e.threadWith}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References`)) as {
          threadId?: string; payload?: { headers?: { name: string; value: string }[] };
        };
        const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? '';
        const parent = h('message-id');
        thread = { threadId: m.threadId, inReplyTo: parent || undefined, references: [h('references'), parent].filter(Boolean).join(' ') || undefined };
      } catch { /* send unthreaded rather than not at all */ }
    }
    const headers = [
      `From: ${encodeHeader(this.cfg.fromName)} <${this.cfg.address}>`,
      `To: ${e.to}`,
      ...(e.replyTo ? [`Reply-To: ${e.replyTo}`] : []),
      `Subject: ${encodeHeader(e.subject)}`,
      `Message-ID: ${messageId}`,
      ...(thread.inReplyTo ? [`In-Reply-To: ${thread.inReplyTo}`] : []),
      ...(thread.references ? [`References: ${thread.references}`] : []),
      'MIME-Version: 1.0',
    ];
    const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');
    let raw: string;
    if (e.html) {
      // multipart/alternative: plain text first (fallback), designed HTML last (what mail apps show).
      const boundary = `bb-${crypto.randomUUID()}`;
      raw = [...headers, `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
        `--${boundary}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(e.text),
        `--${boundary}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(e.html),
        `--${boundary}--`, ''].join('\r\n');
    } else {
      raw = [...headers, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(e.text)].join('\r\n');
    }
    const r = (await this.api('messages/send', { method: 'POST', body: JSON.stringify({ raw: b64url(raw), ...(thread.threadId ? { threadId: thread.threadId } : {}) }) })) as { id: string };
    return { providerId: r.id };
  }

  async listInboundIds(since: Date) {
    const after = Math.floor(since.getTime() / 1000);
    // 1. Mail from anyone else. 2. Replies ("Re:") sent from the desk's own address, which is only
    //    an RSVP when a guest on the list uses that same address (the engine checks the tag).
    const queries = [`in:inbox -from:me after:${after}`, `in:inbox from:me subject:Re after:${after}`];
    const ids = new Set<string>();
    for (const q of queries) {
      const j = (await this.api(`messages?q=${encodeURIComponent(q)}&maxResults=100`)) as { messages?: { id: string }[] };
      for (const m of j.messages ?? []) ids.add(m.id);
    }
    return [...ids];
  }

  async getInbound(id: string): Promise<IncomingEmail | null> {
    const m = (await this.api(`messages/${id}?format=full`)) as Part & { internalDate: string; payload: Part };
    const h = (n: string) => m.payload.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? '';
    return {
      providerId: id,
      from: h('from'),
      to: [h('to'), h('delivered-to'), h('x-original-to')].filter(Boolean).join(', '),
      subject: h('subject'),
      body: textBody(m.payload),
      receivedAt: new Date(Number(m.internalDate)),
    };
  }
}
