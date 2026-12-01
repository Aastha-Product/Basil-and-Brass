export const metadata = { title: 'Basil & Brass · Headcount Desk' };

const css = `
:root{--bg:#f6f3ec;--card:#fffdf8;--ink:#1f1c16;--muted:#6f685b;--line:#e7e0d1;--accent:#2e5a3c;--accent-2:#b0813a;--accent-soft:#e5eee6;--warn:#94590a;--warn-soft:#fbefd9;--bad:#a1332b;--bad-soft:#f9e3e0;--vip:#94590a;--shadow:0 1px 2px rgba(40,30,10,.05),0 4px 16px rgba(40,30,10,.05)}
@media (prefers-color-scheme:dark){:root{--bg:#12110e;--card:#1b1a16;--ink:#efeadf;--muted:#a8a091;--line:#2e2b24;--accent:#86c497;--accent-2:#d9a95a;--accent-soft:#1d2a21;--warn:#e3b264;--warn-soft:#2c2414;--bad:#ef8f86;--bad-soft:#33201d;--vip:#e3b264;--shadow:none}}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-underline-offset:2px}
.wrap{max-width:1160px;margin:0 auto;padding:8px 20px 48px}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 20px;border-bottom:1px solid var(--line);background:var(--card)}
.top .brand{display:flex;align-items:center;gap:10px;font-weight:700;text-decoration:none;color:var(--ink);letter-spacing:-.01em}
.top .brand i{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:8px;background:var(--accent);color:#fff;font:600 15px 'Fraunces',Georgia,serif;font-style:normal}
.top nav{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.top nav a{padding:6px 10px;border-radius:8px;text-decoration:none;color:var(--muted);font-weight:500}
.top nav a:hover{background:var(--accent-soft);color:var(--accent)}
.top nav a.btn{color:#fff;margin-left:6px}.top nav a.btn:hover{background:var(--accent);color:#fff}
h1{font:600 34px/1.15 'Fraunces',Georgia,serif;letter-spacing:-.02em;margin:24px 0 6px}
h2{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);margin:28px 0 10px}
.muted{color:var(--muted)}
.lead{font-size:17px;color:var(--muted);margin:0 0 20px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:var(--shadow)}
a.card{transition:transform .12s ease,border-color .12s ease}a.card:hover{transform:translateY(-2px);border-color:var(--accent)}
.stat{position:relative;overflow:hidden}
.stat:before{content:'';position:absolute;inset:0 auto 0 0;width:4px;background:var(--accent)}
.stat.warn:before{background:var(--accent-2)}.stat.bad:before{background:var(--bad)}
.stat .n{font:600 32px/1.1 'Fraunces',Georgia,serif;margin-bottom:4px}
.stat .l{color:var(--muted);font-size:13px}
.pill{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:600;background:var(--accent-soft);color:var(--accent);white-space:nowrap}
.pill.warn{background:var(--warn-soft);color:var(--warn)}.pill.bad{background:var(--bad-soft);color:var(--bad)}.pill.grey{background:var(--line);color:var(--muted)}
.btn{display:inline-block;background:var(--accent);color:#fff;border:0;border-radius:10px;padding:9px 16px;font-weight:600;text-decoration:none;cursor:pointer;font-size:14px}
.btn:hover{filter:brightness(1.08)}.btn:disabled{opacity:.6;cursor:wait}
.list>*+*{border-top:1px solid var(--line)}
.row{padding:12px 2px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top}
tbody tr:hover{background:var(--bg)}
th{color:var(--muted);font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.scroll{overflow-x:auto}
.bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.bar>i{display:block;height:100%;background:var(--accent)}
pre{white-space:pre-wrap;font:13px/1.5 ui-monospace,'Cascadia Code',Consolas,monospace;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:12px;margin:8px 0}
.vip{color:var(--vip);font-weight:700}
details summary{cursor:pointer;padding:6px 0}
.two{display:grid;gap:20px;grid-template-columns:minmax(0,2fr) minmax(0,1fr)}@media (max-width:860px){.two{grid-template-columns:1fr}}
.drop{border:2px dashed var(--line);border-radius:16px;padding:36px 20px;text-align:center;background:var(--card)}
.drop input[type=file]{margin:8px 0 14px;max-width:100%}
.msg{margin-top:16px;padding:14px 16px;border-radius:12px;border:1px solid}
.msg.ok{border-color:var(--accent);background:var(--accent-soft)}.msg.bad{border-color:var(--bad);background:var(--bad-soft)}
.quote{font-family:'Fraunces',Georgia,serif;font-size:16px}
.desk{margin-top:6px;padding:8px 10px;border-radius:10px;background:var(--accent-soft);font-size:14px}
.event-card .top-line{display:flex;justify-content:space-between;align-items:center;gap:8px}
.event-card .title{font:600 19px/1.25 'Fraunces',Georgia,serif;margin:10px 0 12px}
.foot{margin-top:32px;font-size:12px;color:var(--muted)}
@media (max-width:600px){h1{font-size:28px}.top{padding:10px 14px}.wrap{padding:8px 14px 40px}}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <header className="top">
          <a className="brand" href="/"><i>B</i>Basil &amp; Brass <span className="muted" style={{ fontWeight: 500 }}>· Headcount Desk</span></a>
          <nav>
            <a href="/">Dashboard</a>
            <a href="/status">System check</a>
            <a className="btn" href="/new">New event</a>
          </nav>
        </header>
        <div className="wrap">{children}</div>
      </body>
    </html>
  );
}
