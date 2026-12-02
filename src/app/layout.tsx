import { TopBar } from './Nav';
export const metadata = { title: 'Basil & Brass · Headcount Desk', description: 'Email RSVP desk: invites, reminders, replies, seating and the final headcount.' };

// "Candlelight" (brief kit, Direction A): basil background, ivory text, brass accent.
const css = String.raw`
:root{--bg:#0A1224;--card:#111C33;--card-2:#16233F;--line:#22314F;--ink:#F3EEE2;--muted:#A3B0C8;--brass:#E0B867;--green:#4EA8FF;--green-dim:#23466F;--coral:#F08A63;--blue:#A78BFA;--track:#22314F;
--accent:var(--green);--accent-soft:rgba(78,168,255,.12);--warn:var(--brass);--warn-soft:rgba(224,184,103,.13);--bad:var(--coral);--bad-soft:rgba(240,138,99,.13);--vip:var(--brass);--shadow:0 1px 0 rgba(255,255,255,.02) inset}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
body{background:radial-gradient(1200px 500px at 70% -10%,rgba(224,184,103,.07),transparent 60%),var(--bg)}
a{color:var(--brass);text-underline-offset:3px}
.wrap{max-width:1200px;margin:0 auto;padding:8px 20px 56px}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 24px;border-bottom:1px solid var(--line);background:rgba(10,18,36,.92);backdrop-filter:blur(8px)}
.top .brand{font:500 20px/1 'Playfair Display',Georgia,serif;letter-spacing:.18em;color:var(--brass);text-decoration:none;white-space:nowrap}
.top nav{display:flex;align-items:center;gap:4px;padding:4px;border:1px solid var(--line);border-radius:99px;background:var(--card)}
.top nav a{padding:7px 14px;border-radius:99px;text-decoration:none;color:var(--muted);font-weight:500}
.top nav a:hover{color:var(--ink)}
.top .cta{background:var(--ink);color:#111C33;border-radius:99px;padding:9px 16px;font-weight:600;text-decoration:none;white-space:nowrap}
h1{font:500 40px/1.1 'Playfair Display',Georgia,serif;letter-spacing:-.01em;margin:22px 0 6px}
h2{font:500 21px/1.25 'Playfair Display',Georgia,serif;margin:0 0 14px}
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
.stat .n{font:500 36px/1.1 'Playfair Display',Georgia,serif;margin:4px 0}
.stat .l{color:var(--muted);font-size:13px}
.stat .k{font-size:12px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase}
.pill{display:inline-flex;align-items:center;gap:6px;padding:3px 11px;border-radius:99px;font-size:12.5px;font-weight:600;background:var(--accent-soft);color:var(--green);white-space:nowrap}
.pill.warn{background:var(--warn-soft);color:var(--brass)}.pill.bad{background:var(--bad-soft);color:var(--coral)}.pill.blue{background:rgba(167,139,250,.14);color:var(--blue)}.pill.grey{background:rgba(163,176,200,.12);color:var(--muted)}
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
.seat{display:inline-block;width:14px;height:14px;border-radius:4px;background:transparent;border:1.5px solid #34466A}
.seat.vip{background:var(--brass);border-color:var(--brass)}.seat.guest{background:var(--green);border-color:var(--green)}.seat.plus{background:var(--green-dim);border-color:var(--green-dim)}
.seats .seat{width:100%;aspect-ratio:1;height:auto}
.venue{margin:12px auto 0;max-width:460px;border-top:1px solid #34466A;padding-top:8px;text-align:center;font-size:12px;letter-spacing:.18em;color:var(--muted)}
.steps{display:flex;align-items:flex-start;justify-content:space-between;gap:6px}
.step{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;position:relative;font-size:13.5px;color:var(--muted);text-align:center}
.step .c{width:32px;height:32px;border-radius:99px;display:grid;place-items:center;font-weight:700;background:var(--card-2);color:var(--muted);border:1.5px solid var(--line);z-index:1}
.step.done .c{background:var(--green);color:#0A1224;border-color:var(--green)}.step.done{color:var(--ink)}
.step.now .c{border-color:var(--brass);color:var(--brass);box-shadow:0 0 0 4px rgba(224,184,103,.15)}.step.now{color:var(--ink)}
.step+.step:before{content:'';position:absolute;top:16px;right:50%;width:100%;height:2px;background:var(--line)}
.step.done+.step:before{background:var(--green)}
.countdown{font:500 64px/1 'Playfair Display',Georgia,serif;color:var(--brass)}
.bubble{border-radius:14px;padding:10px 14px;margin:4px 0 10px;max-width:92%}
.bubble.desk{background:rgba(224,184,103,.12);border:1px solid rgba(224,184,103,.3);margin-left:auto}
.bubble.guest{background:var(--card-2);border:1px solid var(--line)}
.chips{display:flex;gap:8px;flex-wrap:wrap}.chip{border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:99px;padding:6px 14px;font:inherit;font-size:13.5px;cursor:pointer}.chip.on{background:var(--brass);color:#1b1408;border-color:var(--brass);font-weight:600}
pre{white-space:pre-wrap;font:13.5px/1.6 ui-monospace,'Cascadia Code',Consolas,monospace;background:var(--card-2);border:1px solid var(--line);border-radius:14px;padding:14px;margin:8px 0;color:var(--ink)}
.vip{color:var(--brass);font-weight:700}
details summary{cursor:pointer;padding:6px 0}
.drop{border:2px dashed #34466A;border-radius:20px;padding:44px 20px;text-align:center;background:var(--card)}
.drop input[type=file]{margin:10px 0 4px;max-width:100%;color:var(--muted)}
.msg{margin-top:16px;padding:16px 18px;border-radius:16px;border:1px solid}
.msg.ok{border-color:rgba(78,168,255,.4);background:var(--accent-soft)}.msg.bad{border-color:rgba(240,138,99,.45);background:var(--bad-soft)}
.quote{font-family:'Playfair Display',Georgia,serif;font-size:16px}
.desk{margin-top:6px;padding:9px 12px;border-radius:12px;background:rgba(224,184,103,.1);border:1px solid rgba(224,184,103,.25);font-size:14px}
.event-card .top-line{display:flex;justify-content:space-between;align-items:center;gap:8px}
.event-card .title{font:500 21px/1.25 'Playfair Display',Georgia,serif;margin:8px 0 12px}
.watch{border:1px solid rgba(224,184,103,.35);background:rgba(224,184,103,.06);border-radius:14px;padding:12px 14px;margin-bottom:10px}
.foot{margin-top:36px;font-size:12px;color:var(--muted)}
/* ---------- motion ---------- */
@keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(78,168,255,.6)}70%{box-shadow:0 0 0 9px rgba(78,168,255,0)}100%{box-shadow:0 0 0 0 rgba(78,168,255,0)}}
@keyframes flicker{0%,100%{transform:scaleY(1) translateY(0);opacity:.95}40%{transform:scaleY(1.12) translateY(-1px);opacity:1}70%{transform:scaleY(.92);opacity:.85}}
@keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
@keyframes ripple{from{transform:translate(-50%,-50%) scale(0);opacity:.55}to{transform:translate(-50%,-50%) scale(1);opacity:0}}
@keyframes sweep{from{left:-60%}to{left:130%}}
.fade>*{animation:fadeUp .5s ease both}.fade>*:nth-child(2){animation-delay:.06s}.fade>*:nth-child(3){animation-delay:.12s}.fade>*:nth-child(4){animation-delay:.18s}
.pulse{display:inline-block;width:8px;height:8px;border-radius:99px;background:var(--green);animation:pulse 2s infinite;vertical-align:middle}
.sk{border-radius:20px;background:linear-gradient(90deg,var(--card) 0,var(--card-2) 50%,var(--card) 100%);background-size:800px 100%;animation:shimmer 1.4s linear infinite;border:1px solid var(--line)}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

/* ---------- buttons: colour + click feedback ---------- */
.btn,.top .cta,.chip{position:relative;overflow:hidden;transition:transform .12s ease,box-shadow .2s ease,filter .2s ease,background .2s ease}
.btn{background:linear-gradient(135deg,#F2D08A 0%,#E0B867 45%,#C9963F 100%);box-shadow:0 6px 18px -8px rgba(224,184,103,.7)}
.btn:hover{transform:translateY(-1px);box-shadow:0 10px 26px -10px rgba(224,184,103,.9);filter:none}
.btn:active,.top .cta:active,.chip:active{transform:translateY(1px) scale(.96)}
.btn.ghost{background:transparent;box-shadow:none}.btn.ghost:hover{border-color:var(--brass);color:var(--brass);box-shadow:0 0 0 3px rgba(224,184,103,.12)}
.btn::before{content:'';position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);transform:skewX(-20deg)}
.btn:hover::before{animation:sweep .7s ease}
.btn::after,.top .cta::after,.chip::after{content:'';position:absolute;left:50%;top:50%;width:260%;aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.55);transform:translate(-50%,-50%) scale(0);opacity:0;pointer-events:none}
.btn:active::after,.top .cta:active::after,.chip:active::after{animation:ripple .55s ease-out}
.top .cta:hover{box-shadow:0 0 0 3px rgba(243,238,226,.15)}
.chip:hover{border-color:var(--brass)}
a.card:active{transform:scale(.99)}

/* ---------- add a guest ---------- */
.addguest{display:grid;gap:10px}
.addguest label{display:grid;gap:5px;font-size:12px;color:var(--muted);letter-spacing:.05em;text-transform:uppercase}
.addguest input[type=email],.addguest input:not([type]),.addguest select{font:inherit;font-size:15px;text-transform:none;letter-spacing:0;color:var(--ink);background:var(--card-2);border:1px solid var(--line);border-radius:12px;padding:10px 12px;outline:none;transition:border-color .15s ease,box-shadow .15s ease}
.addguest input:focus,.addguest select:focus{border-color:var(--brass);box-shadow:0 0 0 3px rgba(224,184,103,.18)}
.addguest .vipbox{display:flex;align-items:center;gap:8px;text-transform:none;font-size:14px;color:var(--ink);letter-spacing:0}
.addguest .vipbox input{width:18px;height:18px;accent-color:var(--brass)}
.addguest .btn{justify-content:center}
.add-card{border-color:rgba(78,168,255,.3);background:linear-gradient(160deg,rgba(78,168,255,.07),transparent 55%),var(--card)}
.card.add-card .addguest{grid-template-columns:1fr}
@media (min-width:980px){.events-add .addguest{grid-template-columns:1fr 1.3fr auto auto;align-items:end}}

/* ---------- caterer card ---------- */
.caterer{border-color:rgba(224,184,103,.35);background:linear-gradient(160deg,rgba(224,184,103,.07),transparent 50%),var(--card)}
.cat-facts{display:flex;gap:12px;flex-wrap:wrap}.cat-facts>div{flex:1;min-width:120px;background:var(--card-2);border-radius:14px;padding:10px 14px;display:flex;flex-direction:column;gap:2px}.cat-facts b{font:500 26px 'Playfair Display',Georgia,serif;color:var(--brass)}
table.menu td{padding:6px 4px;border-bottom:1px solid var(--line)}table.menu th{padding:8px 4px}
table.menu input,.cat-grid input,.cat-grid textarea{width:100%;font:inherit;font-size:14px;color:var(--ink);background:var(--card-2);border:1px solid var(--line);border-radius:10px;padding:8px 10px;outline:none;transition:border-color .15s ease,box-shadow .15s ease}
table.menu input:focus,.cat-grid input:focus,.cat-grid textarea:focus{border-color:var(--brass);box-shadow:0 0 0 3px rgba(224,184,103,.18)}
.icon-btn{background:transparent;border:1px solid var(--line);color:var(--muted);border-radius:8px;width:30px;height:30px;cursor:pointer;transition:all .15s ease}.icon-btn:hover{color:var(--coral);border-color:var(--coral)}.icon-btn:active{transform:scale(.9)}
.cat-grid{display:grid;grid-template-columns:1fr 1.4fr;gap:12px;margin-top:14px}.cat-grid label{display:grid;gap:6px;font-size:12px;color:var(--muted);letter-spacing:.04em}
@media (max-width:700px){.cat-grid{grid-template-columns:1fr}}

/* ---------- dashboard ---------- */
.hero{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap;margin-top:20px;padding:28px 28px 26px;border-radius:24px;border:1px solid rgba(224,184,103,.25);
 background:radial-gradient(600px 220px at 85% 0%,rgba(224,184,103,.18),transparent 70%),radial-gradient(500px 220px at 0% 100%,rgba(78,168,255,.10),transparent 70%),linear-gradient(160deg,#142140,#0D1730)}
.hero h1{font-size:46px}
.hero-side{text-align:right;position:relative;z-index:1;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.clock{font:500 34px/1 'Playfair Display',Georgia,serif;color:var(--brass);font-variant-numeric:tabular-nums}
.status-line{margin-top:8px;font-size:13px;color:var(--ink);display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:99px;background:rgba(78,168,255,.1);border:1px solid rgba(78,168,255,.25)}
.candles{position:absolute;right:38%;bottom:0;display:flex;gap:18px;opacity:.5;pointer-events:none}
.candles i{display:block;width:12px;height:46px;border-radius:3px 3px 0 0;background:linear-gradient(#f3eee2,#c9bfa8);position:relative}
.candles i:nth-child(2){height:62px}.candles i:nth-child(3){height:38px}
.candles i::before{content:'';position:absolute;left:50%;top:-20px;width:10px;height:16px;margin-left:-5px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:radial-gradient(circle at 50% 70%,#fff6d6,#E0B867 55%,rgba(240,138,99,.0) 75%);animation:flicker 1.6s ease-in-out infinite;transform-origin:50% 100%;filter:drop-shadow(0 0 8px rgba(224,184,103,.9))}
.candles i:nth-child(2)::before{animation-delay:.4s}.candles i:nth-child(3)::before{animation-delay:.8s}
.tile{position:relative;overflow:hidden;transition:transform .15s ease,border-color .15s ease}
.tile:hover{transform:translateY(-3px)}
.tile .tile-top{display:flex;align-items:center;gap:10px}
.tile .ic{display:grid;place-items:center;width:36px;height:36px;border-radius:12px}
.tile .k{font-size:12px;color:var(--muted);letter-spacing:.07em;text-transform:uppercase}
.tile .n{font:500 40px/1.1 'Playfair Display',Georgia,serif;margin:12px 0 2px}.tile .of{font-size:20px;color:var(--muted)}
.tile .l{color:var(--muted);font-size:13px;margin-bottom:12px}
.bar.thin{height:5px}
.tile.green .ic{background:rgba(78,168,255,.14);color:var(--green)}.tile.green .bar>i{background:var(--green)}.tile.green:hover{border-color:rgba(78,168,255,.5)}
.tile.brass .ic{background:rgba(224,184,103,.16);color:var(--brass)}.tile.brass .bar>i{background:linear-gradient(90deg,#C9963F,#F2D08A)}.tile.brass:hover{border-color:rgba(224,184,103,.55)}
.tile.coral .ic{background:rgba(240,138,99,.15);color:var(--coral)}.tile.coral .bar>i{background:var(--coral)}.tile.coral:hover{border-color:rgba(240,138,99,.5)}
.tile.blue .ic{background:rgba(167,139,250,.15);color:var(--blue)}.tile.blue .bar>i{background:var(--blue)}.tile.blue:hover{border-color:rgba(167,139,250,.5)}
.tile::after{content:'';position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;opacity:.07;background:currentColor}
.tile.green::after{color:var(--green)}.tile.brass::after{color:var(--brass)}.tile.coral::after{color:var(--coral)}.tile.blue::after{color:var(--blue)}
.next-card{display:flex !important;gap:26px;align-items:center;flex-wrap:wrap;padding:26px}
.next-stats{display:flex;gap:22px;margin-top:16px;flex-wrap:wrap;align-items:flex-end}
.big-time{font:500 34px/1 'Playfair Display',Georgia,serif;color:var(--brass);font-variant-numeric:tabular-nums}
.mini{display:flex;flex-direction:column}.mini b{font:500 24px/1 'Playfair Display',Georgia,serif}.mini span{font-size:12px;color:var(--muted)}.mini.vipm b{color:var(--brass)}
.quiet{text-align:center;padding:44px 20px}
.flame{width:44px;height:64px;margin:0 auto 14px;position:relative}
.flame i{position:absolute;left:50%;bottom:0;width:24px;height:40px;margin-left:-12px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:radial-gradient(circle at 50% 70%,#fff6d6,#E0B867 50%,#F08A63 80%);animation:flicker 1.6s ease-in-out infinite;transform-origin:50% 100%;filter:drop-shadow(0 0 16px rgba(224,184,103,.8))}
h2.sec{margin:26px 0 12px}
.flow{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;padding:18px}
.flow-step{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;font-size:12.5px;color:var(--muted);padding:6px 2px;border-radius:14px;transition:background .2s ease}
.flow-step:hover{background:var(--card-2)}
.flow-step b{color:var(--ink);font-size:13.5px}
.flow-ic{display:grid;place-items:center;width:40px;height:40px;border-radius:14px;background:linear-gradient(145deg,rgba(224,184,103,.22),rgba(78,168,255,.12));color:var(--brass);margin-bottom:4px;border:1px solid rgba(224,184,103,.25)}
.flow-step em{position:absolute;right:-9px;top:16px;font-style:normal;color:#34466A}
@media (max-width:860px){.flow{grid-template-columns:repeat(4,1fr)}.flow-step em{display:none}}
.convo{display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--line)}.convo:first-child{border-top:0}
.avatar{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;font-weight:700;font-size:13px;color:#0A1224;background:linear-gradient(135deg,var(--green),#A9D4FF)}
.avatar.sm{width:20px;height:20px;border-radius:6px;font-size:11px;background:linear-gradient(135deg,#F2D08A,#C9963F);display:inline-grid;margin-right:8px;vertical-align:middle}
.desk-tag{font-size:12px;font-weight:600;color:var(--brass);margin-bottom:4px}
.alert{display:flex;gap:12px;padding:12px 14px;border-radius:14px;margin-bottom:10px;text-decoration:none;color:var(--ink);border:1px solid rgba(224,184,103,.3);border-left:4px solid var(--brass);background:rgba(224,184,103,.06);transition:transform .12s ease,background .2s ease}
.alert:hover{transform:translateX(3px);background:rgba(224,184,103,.1)}
.alert.bad{border-color:rgba(240,138,99,.35);border-left-color:var(--coral);background:rgba(240,138,99,.07)}
.alert-ic{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:rgba(224,184,103,.16);color:var(--brass)}
.alert.bad .alert-ic{background:rgba(240,138,99,.16);color:var(--coral)}
.allclear{display:flex;align-items:center;gap:10px;padding:14px;border-radius:14px;background:rgba(78,168,255,.08);border:1px solid rgba(78,168,255,.25);color:var(--green)}
.past{display:flex;gap:14px;align-items:center;padding:12px 6px;border-top:1px solid var(--line);text-decoration:none;color:inherit;border-radius:12px;transition:background .2s ease}
.past:first-of-type{border-top:0}.past:hover{background:var(--card-2)}
.promise ul{list-style:none;padding:0;margin:0;display:grid;gap:10px;font-size:14px}
.promise li{display:flex;gap:10px;align-items:flex-start}.promise li svg{color:var(--green);flex:none;margin-top:2px}
@media (max-width:700px){.hero{padding:22px 18px}.hero h1{font-size:34px}.hero-side{text-align:left;align-items:flex-start}.candles{display:none}.clock{font-size:26px}}
@media (max-width:700px){h1{font-size:30px}.countdown{font-size:44px}.top{padding:10px 12px;flex-wrap:wrap}.top nav a{padding:6px 10px}.wrap{padding:8px 14px 40px}.step{font-size:11px}}
.top nav a.on{background:var(--brass);color:#1b1408;font-weight:600}
.toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:18px 0 14px}
.search{font:inherit;font-size:14px;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:99px;padding:9px 16px;min-width:240px;outline:none}.search:focus{border-color:var(--brass)}
.event-row .title{font:500 20px/1.25 'Playfair Display',Georgia,serif}
.event-row .meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:12.5px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}
.split{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}
.sticky{position:sticky;top:84px}
.guest-row{display:flex;gap:12px;align-items:center;width:100%;background:transparent;border:0;border-radius:14px;padding:10px 12px;color:var(--ink);font:inherit;cursor:pointer;transition:background .15s ease}
.guest-row:hover{background:var(--card-2)}.guest-row.on{background:var(--card-2);box-shadow:inset 3px 0 0 var(--brass)}
.ellip{display:block;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.avatar.lg{width:52px;height:52px;font-size:18px}
.hist{display:block;padding:12px;border:1px solid var(--line);border-radius:14px;margin-top:10px;color:inherit;text-decoration:none;transition:border-color .15s ease}.hist:hover{border-color:var(--brass)}
pre.report{margin:12px 0 0;width:100%;background:var(--card-2);border:1px solid var(--line);border-radius:12px;padding:14px;font:13.5px/1.6 ui-monospace,Consolas,monospace;white-space:pre-wrap;color:var(--ink)}
.archive>div{align-items:flex-start}
.wizard{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 16px}
.wstep{display:flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid var(--line);border-radius:99px;color:var(--muted);font-size:14px;font-weight:500}
.wstep span{width:24px;height:24px;border-radius:99px;display:grid;place-items:center;background:var(--card-2);font-size:12.5px;font-weight:700}
.wstep.now{border-color:var(--brass);color:var(--ink)}.wstep.now span{background:var(--brass);color:#1b1408}
.wstep.done{color:var(--ink)}.wstep.done span{background:var(--green);color:#0A1224}
a.card.sample{display:flex;flex-direction:column;gap:4px;padding:14px 16px;font-size:14px}
.readout{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 4px;padding:12px;background:var(--card-2);border-radius:12px}
.readout span{display:block;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}.readout b{font-size:15px}
.rules{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:8px;font-size:14px}.rules b{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:99px;background:var(--brass);color:#1b1408;font-size:12px;margin-right:6px}
.seatbar{display:flex;gap:3px;height:16px;border-radius:99px;overflow:hidden}.seatbar i{display:block;height:100%;min-width:6px}
.dot{flex:none;width:28px;height:28px;border-radius:99px;display:grid;place-items:center;background:var(--card-2);color:var(--muted);font-weight:700}.dot.ok{background:var(--green);color:#0A1224}.dot.bad{background:var(--coral);color:#1b1408}
.tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}.tags .pill{font-size:11px;padding:1px 8px}
ol.scen{margin:6px 0 12px;padding-left:20px;font-size:14px}ol.scen li{margin:3px 0}
ul.checks{list-style:none;padding:0;margin:6px 0;display:grid;gap:6px;font-size:14px}ul.checks li{display:flex;gap:8px;align-items:baseline}ul.checks li span{font-weight:700}ul.checks li.ok span{color:var(--green)}ul.checks li.bad span{color:var(--coral)}ul.checks em{color:var(--muted);font-style:normal;font-size:12.5px}
.hist-dots{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.hist-dots span{width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-size:12px;font-weight:700}.hist-dots .ok{background:var(--accent-soft);color:var(--green)}.hist-dots .bad{background:var(--bad-soft);color:var(--coral)}
.top nav{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.top nav a{white-space:nowrap}
.evedit{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px 16px;margin-top:16px;padding:16px;background:var(--card-2);border:1px solid var(--line);border-radius:16px}
.evedit label{display:grid;gap:6px;font-size:12.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.evedit select,.evedit input{font:inherit;font-size:15px;letter-spacing:0;text-transform:none;font-weight:500;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;outline:none;width:100%;box-sizing:border-box}
.evedit select:focus,.evedit input:focus{border-color:var(--brass)}
.capbox{display:flex;gap:8px;align-items:center}.capbox input{text-align:center;max-width:110px}
.capbox button{flex:none;width:40px;height:40px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:20px;cursor:pointer}.capbox button:hover{border-color:var(--brass)}
@media (max-width:700px){.evedit{grid-template-columns:1fr}}
details.more-feed>summary,details.reply-drop>summary{list-style:none;cursor:pointer}
details.more-feed>summary::-webkit-details-marker,details.reply-drop>summary::-webkit-details-marker{display:none}
details.more-feed>summary{display:flex;justify-content:center;align-items:center;gap:8px;margin:10px 0 4px;padding:10px;border:1px dashed var(--line);border-radius:12px;color:var(--brass);font-weight:600;font-size:14px;transition:background .15s ease}
details.more-feed>summary:hover{background:var(--card-2)}
details.more-feed>summary i,details.reply-drop .desk-tag i{font-style:normal;transition:transform .2s ease;display:inline-block;margin-left:auto}
details.more-feed[open]>summary i,details.reply-drop[open] .desk-tag i{transform:rotate(180deg)}
details.more-feed[open]>summary span::after{content:' (hide)';color:var(--muted);font-weight:400}
details.reply-drop .desk-tag{display:flex;align-items:center;gap:6px}
details.reply-drop[open] .gist{display:none}
details.reply-drop .full{white-space:pre-wrap;margin-top:6px;font-size:13.5px;line-height:1.55}
.rsvp-wrap{position:relative;z-index:0;max-width:560px;margin:0 auto;padding:18px 0 40px;color:#1C2333;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
.rsvp-wrap:before{content:'';position:fixed;inset:0;background:#EEF1F7;z-index:-1}
.rsvp-brand{font:700 13px/1 'Playfair Display',Georgia,serif;letter-spacing:.32em;color:#14254A;margin:6px 6px 14px}
.rsvp-card{background:#fff;border-radius:22px;padding:30px 28px;border-top:6px solid #B08A3E;box-shadow:0 10px 30px rgba(20,37,74,.08)}
.rsvp-card .muted{color:#5B6577}
.rsvp-kicker{font:700 12px/1.5 'Plus Jakarta Sans',sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#B08A3E}
.rsvp-title{font:400 34px/1.18 'Playfair Display',Georgia,serif;color:#14254A;margin:10px 0 6px}
.rsvp-close{font-size:14px;color:#5B6577;margin-bottom:16px}.rsvp-close b{color:#1C2333}
.rsvp-dots{display:flex;gap:6px;margin:6px 0 18px}.rsvp-dots i{flex:1;height:5px;border-radius:99px;background:#E3E7EF}.rsvp-dots i.on{background:#14254A}
.rsvp-hi{font-size:16px;margin:0 0 6px}
.rsvp-q{font:600 22px/1.3 'Playfair Display',Georgia,serif;color:#14254A;margin:6px 0 12px}
.rsvp-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 6px}
.rsvp-opt{padding:18px 12px;border-radius:16px;border:2px solid #E3E7EF;background:#fff;color:#14254A;font:700 16px/1.3 'Plus Jakarta Sans',sans-serif;cursor:pointer;transition:all .15s ease}
.rsvp-opt:hover{border-color:#14254A}.rsvp-opt.sel{background:#14254A;color:#fff;border-color:#14254A}.rsvp-opt.sel.no{background:#5B6577;border-color:#5B6577}
.rsvp-count{display:flex;align-items:center;justify-content:center;gap:22px;margin:14px 0}
.rsvp-count button,.rsvp-mini button{width:48px;height:48px;border-radius:99px;border:2px solid #E3E7EF;background:#fff;font:600 24px/1 sans-serif;color:#14254A;cursor:pointer}
.rsvp-count div{text-align:center;min-width:110px}.rsvp-count b{display:block;font:500 46px/1 'Playfair Display',Georgia,serif;color:#14254A}.rsvp-count span{font-size:13px;color:#5B6577}
.rsvp-quick,.rsvp-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:6px 0 12px}.rsvp-chips{justify-content:flex-start}
.rsvp-chip{padding:9px 15px;border-radius:99px;border:1.5px solid #CFDDF5;background:#fff;color:#14254A;font:500 14.5px/1.2 'Plus Jakarta Sans',sans-serif;cursor:pointer;transition:all .15s ease}
.rsvp-chip:hover{border-color:#2F6FD6}.rsvp-chip.sel{background:#EAF1FC;border-color:#2F6FD6;color:#14254A;font-weight:700}
.rsvp-per{display:grid;gap:8px;margin:6px 0 12px;padding:12px;background:#F6F8FB;border-radius:14px}
.rsvp-per>div{display:flex;align-items:center;gap:12px}.rsvp-per span{flex:1;font-weight:600}.rsvp-per em{font-style:normal;color:#5B6577;font-size:13px}
.rsvp-mini{display:flex;align-items:center;gap:10px}.rsvp-mini button{width:34px;height:34px;font-size:18px}.rsvp-mini b{min-width:18px;text-align:center}
.rsvp-label{display:grid;gap:6px;font-size:13.5px;font-weight:600;color:#5B6577;margin:10px 0}
.rsvp-label input,.rsvp-label textarea{font:inherit;font-weight:400;font-size:15px;color:#1C2333;border:1.5px solid #E3E7EF;border-radius:12px;padding:10px 12px;outline:none;background:#fff}.rsvp-label input:focus,.rsvp-label textarea:focus{border-color:#2F6FD6}
.rsvp-nav{display:flex;justify-content:space-between;gap:10px;margin-top:16px}
.rsvp-next{flex:1;max-width:260px;margin-left:auto;padding:14px 18px;border-radius:99px;border:0;background:#14254A;color:#fff;font:700 15.5px/1 'Plus Jakarta Sans',sans-serif;cursor:pointer}.rsvp-next:disabled{opacity:.6}
.rsvp-back{padding:14px 16px;border-radius:99px;border:1.5px solid #E3E7EF;background:#fff;color:#14254A;font:600 14.5px/1 'Plus Jakarta Sans',sans-serif;cursor:pointer}
.rsvp-sum{width:100%;border-collapse:collapse;margin:6px 0 8px}.rsvp-sum td{padding:12px 0;border-top:1px solid #E3E7EF;font-size:15.5px}.rsvp-sum td:first-child{width:34%;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:#5B6577;font-weight:600}.rsvp-sum td:last-child{font-weight:600}
.rsvp-note{background:#F7F0E1;border-left:4px solid #B08A3E;border-radius:12px;padding:12px 14px;font-size:14.5px;margin:6px 0 12px}.rsvp-note.bad{background:#FBECE8;border-color:#B4442E}
.rsvp-tick{width:64px;height:64px;margin:6px auto 8px;border-radius:99px;display:grid;place-items:center;background:#E7F5EE;color:#1F7A4D;font-size:30px;font-weight:700}
.rsvp-foot{margin-top:22px;padding-top:16px;border-top:1px solid #E3E7EF;font:italic 17px/1.5 'Playfair Display',Georgia,serif;color:#14254A}.rsvp-foot b{font-style:normal}
.rsvp-small{text-align:center;font-size:13px;color:#5B6577;margin-top:14px}
@media (max-width:520px){.rsvp-card{padding:24px 18px}.rsvp-title{font-size:28px}}
@media (max-width:860px){.split{grid-template-columns:1fr}.sticky{position:static}.search{min-width:0;width:100%}.top nav{order:3;width:100%;justify-content:space-between;overflow-x:auto}}
`;


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0A1224" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        <TopBar />
        <div className="wrap">{children}</div>
      </body>
    </html>
  );
}
