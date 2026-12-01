export const metadata = { title: 'Basil & Brass · Headcount Desk', description: 'Email RSVP desk: invites, reminders, replies, seating and the final headcount.' };

// "Candlelight" (brief kit, Direction A): basil background, ivory text, brass accent.
const css = String.raw`
:root{--bg:#0B1711;--card:#12221A;--card-2:#172a20;--line:#22382A;--ink:#F3EEE2;--muted:#A9B5A9;--brass:#E0B867;--green:#6FD39A;--green-dim:#2E5E43;--coral:#F08A63;--blue:#8FB4E8;--track:#22382A;
--accent:var(--green);--accent-soft:rgba(111,211,154,.12);--warn:var(--brass);--warn-soft:rgba(224,184,103,.13);--bad:var(--coral);--bad-soft:rgba(240,138,99,.13);--vip:var(--brass);--shadow:0 1px 0 rgba(255,255,255,.02) inset}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
body{background:radial-gradient(1200px 500px at 70% -10%,rgba(224,184,103,.07),transparent 60%),var(--bg)}
a{color:var(--brass);text-underline-offset:3px}
.wrap{max-width:1200px;margin:0 auto;padding:8px 20px 56px}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 24px;border-bottom:1px solid var(--line);background:rgba(11,23,17,.92);backdrop-filter:blur(8px)}
.top .brand{font:500 20px/1 'Fraunces',Georgia,serif;letter-spacing:.18em;color:var(--brass);text-decoration:none;white-space:nowrap}
.top nav{display:flex;align-items:center;gap:4px;padding:4px;border:1px solid var(--line);border-radius:99px;background:var(--card)}
.top nav a{padding:7px 14px;border-radius:99px;text-decoration:none;color:var(--muted);font-weight:500}
.top nav a:hover{color:var(--ink)}
.top .cta{background:var(--ink);color:#12221A;border-radius:99px;padding:9px 16px;font-weight:600;text-decoration:none;white-space:nowrap}
h1{font:500 40px/1.1 'Fraunces',Georgia,serif;letter-spacing:-.01em;margin:22px 0 6px}
h2{font:500 21px/1.25 'Fraunces',Georgia,serif;margin:0 0 14px}
.kicker{font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.muted{color:var(--muted)}
.mono{font-family:ui-monospace,'Cascadia Code',Consolas,monospace}
.lead{font-size:17px;color:var(--muted);margin:0 0 22px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.g3{display:grid;gap:16px;grid-template-columns:repeat(3,minmax(0,1fr))}
.g2{display:grid;gap:16px;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr)}
.two{display:grid;gap:20px;grid-template-columns:minmax(0,2fr) minmax(0,1fr)}
@media (max-width:980px){.g3{grid-template-columns:1fr 1fr}.g2,.two{grid-template-columns:1fr}}
@media (max-width:640px){.g3{grid-template-columns:1fr}.grid.stats{grid-template-columns:1fr 1fr;gap:10px}.stat .n{font-size:28px}.card{padding:16px}}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px}
.card.glow{border-color:rgba(224,184,103,.35);background:linear-gradient(160deg,rgba(224,184,103,.08),transparent 55%),var(--card)}
a.card{display:block;transition:transform .12s ease,border-color .12s ease;color:inherit;text-decoration:none}a.card:hover{transform:translateY(-2px);border-color:var(--brass)}
.stat .n{font:500 36px/1.1 'Fraunces',Georgia,serif;margin:4px 0}
.stat .l{color:var(--muted);font-size:13px}
.stat .k{font-size:12px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase}
.pill{display:inline-flex;align-items:center;gap:6px;padding:3px 11px;border-radius:99px;font-size:12.5px;font-weight:600;background:var(--accent-soft);color:var(--green);white-space:nowrap}
.pill.warn{background:var(--warn-soft);color:var(--brass)}.pill.bad{background:var(--bad-soft);color:var(--coral)}.pill.blue{background:rgba(143,180,232,.14);color:var(--blue)}.pill.grey{background:rgba(169,181,169,.12);color:var(--muted)}
.pill.id{background:transparent;color:var(--brass);padding:0;font-family:ui-monospace,Consolas,monospace;font-weight:500}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--brass);color:#1b1408;border:0;border-radius:99px;padding:11px 20px;font-weight:700;text-decoration:none;cursor:pointer;font-size:14.5px}
.btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
.btn:hover{filter:brightness(1.07)}.btn:disabled{opacity:.6;cursor:wait}
.list>*+*{border-top:1px solid var(--line)}
.row{padding:12px 2px}
table{width:100%;border-collapse:collapse;font-size:14.5px}
th,td{text-align:left;padding:14px 10px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:11.5px;text-transform:uppercase;letter-spacing:.09em}
tbody tr:hover{background:rgba(255,255,255,.015)}
tr.vip-row{background:rgba(224,184,103,.05)}
.scroll{overflow-x:auto}
.bar{height:8px;border-radius:99px;background:var(--track);overflow:hidden;flex:1}.bar>i{display:block;height:100%;border-radius:99px;background:var(--green)}
.barrow{display:flex;align-items:center;gap:12px;margin:10px 0}.barrow>span{width:110px;flex:none}.barrow>b{width:34px;text-align:right;font-weight:600}
.stack{display:flex;height:10px;border-radius:99px;overflow:hidden;background:var(--track);margin:6px 0 10px}.stack>i{display:block;height:100%}
.legend{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:13px;color:var(--muted)}.legend span{display:inline-flex;align-items:center;gap:6px}
.dot{display:inline-block;width:9px;height:9px;border-radius:99px}
.seatplan{background:var(--card-2);border-radius:16px;padding:18px 14px 12px;margin-bottom:12px}
.seats{display:grid;grid-template-columns:repeat(auto-fill,minmax(18px,1fr));gap:6px;max-width:460px;margin:0 auto}
.seat{display:inline-block;width:14px;height:14px;border-radius:4px;background:transparent;border:1.5px solid #3a5544}
.seat.vip{background:var(--brass);border-color:var(--brass)}.seat.guest{background:var(--green);border-color:var(--green)}.seat.plus{background:var(--green-dim);border-color:var(--green-dim)}
.seats .seat{width:100%;aspect-ratio:1;height:auto}
.venue{margin:12px auto 0;max-width:460px;border-top:1px solid #3a5544;padding-top:8px;text-align:center;font-size:12px;letter-spacing:.18em;color:var(--muted)}
.steps{display:flex;align-items:flex-start;justify-content:space-between;gap:6px}
.step{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;position:relative;font-size:13.5px;color:var(--muted);text-align:center}
.step .c{width:32px;height:32px;border-radius:99px;display:grid;place-items:center;font-weight:700;background:var(--card-2);color:var(--muted);border:1.5px solid var(--line);z-index:1}
.step.done .c{background:var(--green);color:#0B1711;border-color:var(--green)}.step.done{color:var(--ink)}
.step.now .c{border-color:var(--brass);color:var(--brass);box-shadow:0 0 0 4px rgba(224,184,103,.15)}.step.now{color:var(--ink)}
.step+.step:before{content:'';position:absolute;top:16px;right:50%;width:100%;height:2px;background:var(--line)}
.step.done+.step:before{background:var(--green)}
.countdown{font:500 64px/1 'Fraunces',Georgia,serif;color:var(--brass)}
.bubble{border-radius:14px;padding:10px 14px;margin:4px 0 10px;max-width:92%}
.bubble.desk{background:rgba(224,184,103,.12);border:1px solid rgba(224,184,103,.3);margin-left:auto}
.bubble.guest{background:var(--card-2);border:1px solid var(--line)}
.chips{display:flex;gap:8px;flex-wrap:wrap}.chip{border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:99px;padding:6px 14px;font:inherit;font-size:13.5px;cursor:pointer}.chip.on{background:var(--brass);color:#1b1408;border-color:var(--brass);font-weight:600}
pre{white-space:pre-wrap;font:13.5px/1.6 ui-monospace,'Cascadia Code',Consolas,monospace;background:var(--card-2);border:1px solid var(--line);border-radius:14px;padding:14px;margin:8px 0;color:var(--ink)}
.vip{color:var(--brass);font-weight:700}
details summary{cursor:pointer;padding:6px 0}
.drop{border:2px dashed #3a5544;border-radius:20px;padding:44px 20px;text-align:center;background:var(--card)}
.drop input[type=file]{margin:10px 0 4px;max-width:100%;color:var(--muted)}
.msg{margin-top:16px;padding:16px 18px;border-radius:16px;border:1px solid}
.msg.ok{border-color:rgba(111,211,154,.4);background:var(--accent-soft)}.msg.bad{border-color:rgba(240,138,99,.45);background:var(--bad-soft)}
.quote{font-family:'Fraunces',Georgia,serif;font-size:16px}
.desk{margin-top:6px;padding:9px 12px;border-radius:12px;background:rgba(224,184,103,.1);border:1px solid rgba(224,184,103,.25);font-size:14px}
.event-card .top-line{display:flex;justify-content:space-between;align-items:center;gap:8px}
.event-card .title{font:500 21px/1.25 'Fraunces',Georgia,serif;margin:8px 0 12px}
.watch{border:1px solid rgba(224,184,103,.35);background:rgba(224,184,103,.06);border-radius:14px;padding:12px 14px;margin-bottom:10px}
.foot{margin-top:36px;font-size:12px;color:var(--muted)}
@media (max-width:700px){h1{font-size:30px}.countdown{font-size:44px}.top{padding:10px 12px;flex-wrap:wrap}.top nav a{padding:6px 10px}.wrap{padding:8px 14px 40px}.step{font-size:11px}}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0B1711" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <header className="top">
          <a className="brand" href="/">BASIL &amp; BRASS</a>
          <nav>
            <a href="/">Home</a>
            <a href="/status">System</a>
          </nav>
          <a className="cta" href="/new">+ New event</a>
        </header>
        <div className="wrap">{children}</div>
      </body>
    </html>
  );
}
