export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  /** Designed HTML version; the plain text is always sent alongside it. */
  html?: string;
  replyTo?: string;
  /** Provider ID of an earlier message in the same conversation; the send is threaded under it (In-Reply-To/References). */
  threadWith?: string;
}
export interface IncomingEmail {
  providerId: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  receivedAt: Date;
}
export interface EmailGateway {
  /** Address the system sends from; replies come back here. */
  address(): string;
  send(email: OutgoingEmail): Promise<{ providerId: string }>;
  listInboundIds(since: Date): Promise<string[]>;
  getInbound(providerId: string): Promise<IncomingEmail | null>;
}

/** Test double: records everything sent and lets a test push replies in. */
export class MockGateway implements EmailGateway {
  sent: (OutgoingEmail & { providerId: string })[] = [];
  inbox: IncomingEmail[] = [];
  failNext = 0;
  private n = 0;
  address() {
    return 'rsvp@basilbrass.test';
  }
  async send(email: OutgoingEmail) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error('simulated send failure');
    }
    const providerId = `out-${++this.n}`;
    this.sent.push({ ...email, providerId });
    return { providerId };
  }
  async listInboundIds() {
    return this.inbox.map((i) => i.providerId);
  }
  async getInbound(id: string) {
    return this.inbox.find((i) => i.providerId === id) ?? null;
  }
  reply(from: string, body: string, at: Date, opts: { to?: string; subject?: string } = {}) {
    this.inbox.push({
      providerId: `in-${++this.n}`,
      from,
      to: opts.to ?? this.address(),
      subject: opts.subject ?? 'Re: RSVP',
      body,
      receivedAt: at,
    });
  }
}
