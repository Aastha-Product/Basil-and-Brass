/* Minimal typings for the parts of imapflow this app uses (the package ships no TypeScript types). */
declare module 'imapflow' {
  interface Address { name?: string; address?: string }
  interface Envelope { date?: string | Date; subject?: string; messageId?: string; from?: Address[]; to?: Address[] }
  interface FetchMessage { uid: number; envelope?: Envelope; internalDate?: string | Date; source?: Buffer; labels?: Set<string> | string[]; flags?: Set<string> }
  interface Lock { release(): void }
  export class ImapFlow {
    constructor(opts: { host: string; port: number; secure: boolean; auth: { user: string; pass: string }; logger?: false | object });
    connect(): Promise<void>;
    logout(): Promise<void>;
    getMailboxLock(path: string): Promise<Lock>;
    search(query: Record<string, unknown>, opts?: { uid?: boolean }): Promise<number[] | false>;
    fetch(range: number[] | string, query: Record<string, unknown>, opts?: { uid?: boolean }): AsyncIterable<FetchMessage>;
    fetchOne(seq: string, query: Record<string, unknown>, opts?: { uid?: boolean }): Promise<FetchMessage | false>;
  }
}
