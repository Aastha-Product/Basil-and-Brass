'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/events', label: 'Events' },
  { href: '/guests', label: 'Guests' },
  { href: '/inbox', label: 'Inbox' },
  { href: '/waitlist', label: 'Waitlist' },
  { href: '/reports', label: 'Reports' },
];

/** The host's top bar. Hidden on the guest RSVP page: guests never see the dashboard. */
export function TopBar() {
  const path = usePathname() ?? '/';
  if (path.startsWith('/rsvp')) return null;
  return (
    <header className="top">
      <a className="brand" href="/">BASIL &amp; BRASS</a>
      <Nav />
      <a className="cta" href="/new">+ New event</a>
    </header>
  );
}

/** Top navigation with the current page highlighted. */
export default function Nav() {
  const path = usePathname() ?? '/';
  const on = (h: string) => (h === '/' ? path === '/' : path === h || path.startsWith(h + '/'));
  return (
    <nav>
      {LINKS.map((l) => <a key={l.href} href={l.href} className={on(l.href) ? 'on' : ''}>{l.label}</a>)}
    </nav>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Shared loader for the Events, Guests and Reports pages (refreshes every 15 s). */
export function useOverview() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => fetch('/api/overview', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (alive) { if (j.error) setErr(true); else { setD(j); setErr(false); } } }).catch(() => alive && setErr(true));
    load();
    const t = setInterval(load, 15000);
    // Keep live events moving while the page is open (same idempotent step as the scheduler).
    const k = setInterval(() => fetch('/api/tick', { cache: 'no-store' }).catch(() => {}), 30000);
    return () => { alive = false; clearInterval(t); clearInterval(k); };
  }, []);
  return { d, err };
}

export function PageHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="pagehead">
      <h1 style={{ margin: '6px 0 4px' }}>{title}</h1>
      <p className="lead" style={{ margin: 0 }}>{sub}</p>
    </div>
  );
}
