export const metadata = { title: 'Basil & Brass · Headcount Desk' };

const css = `
:root{--bg:#f7f5f0;--card:#fff;--ink:#1d1b16;--muted:#6b665c;--line:#e6e1d6;--accent:#2f5d3a;--accent-soft:#e7efe8;--warn:#9a5b00;--warn-soft:#fbf0dc;--bad:#a33;--bad-soft:#fbe5e5;--vip:#7a4b00}
@media (prefers-color-scheme:dark){:root{--bg:#141310;--card:#1d1c18;--ink:#eeeae0;--muted:#a39d90;--line:#2f2d27;--accent:#7fc08f;--accent-soft:#1f2d22;--warn:#e6b25e;--warn-soft:#2e2615;--bad:#f08a8a;--bad-soft:#331b1b;--vip:#e6b25e}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
a{color:var(--accent)}
.wrap{max-width:1100px;margin:0 auto;padding:16px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--card)}
.top .brand{font-weight:700;text-decoration:none;color:var(--ink)}
.top nav a{margin-left:16px;text-decoration:none;color:var(--muted)}
.top nav a.btn{color:#fff}
h1{font-size:26px;margin:16px 0 4px}h2{font-size:17px;margin:24px 0 8px}
.muted{color:var(--muted)}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
.stat .n{font-size:28px;font-weight:700}
.stat .l{color:var(--muted);font-size:13px}
.pill{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;font-weight:600;background:var(--accent-soft);color:var(--accent)}
.pill.warn{background:var(--warn-soft);color:var(--warn)}.pill.bad{background:var(--bad-soft);color:var(--bad)}.pill.grey{background:var(--line);color:var(--muted)}
.btn{display:inline-block;background:var(--accent);color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:600;text-decoration:none;cursor:pointer}
.btn:disabled{opacity:.6}
.list>*+*{border-top:1px solid var(--line)}
.row{padding:10px 0}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase}
.scroll{overflow-x:auto}
.bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.bar>i{display:block;height:100%;background:var(--accent)}
pre{white-space:pre-wrap;font:13px/1.45 ui-monospace,Consolas,monospace;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:10px;margin:6px 0}
.vip{color:var(--vip);font-weight:700}
details summary{cursor:pointer}
.two{display:grid;gap:16px;grid-template-columns:2fr 1fr}@media (max-width:800px){.two{grid-template-columns:1fr}}
.drop{border:2px dashed var(--line);border-radius:12px;padding:28px;text-align:center;background:var(--card)}
.msg{margin-top:16px;padding:12px;border-radius:10px;border:1px solid}
.msg.ok{border-color:var(--accent);background:var(--accent-soft)}.msg.bad{border-color:var(--bad);background:var(--bad-soft)}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <header className="top">
          <a className="brand" href="/">Basil &amp; Brass · Headcount Desk</a>
          <nav>
            <a href="/">Dashboard</a>
            <a href="/api/health">System check</a>
            <a className="btn" href="/new">New event</a>
          </nav>
        </header>
        <div className="wrap">{children}</div>
      </body>
    </html>
  );
}
