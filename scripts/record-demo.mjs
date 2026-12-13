// Records the standalone demo (static/app/demo-build, mock bridge running the same src/core.js logic).
// Usage: (cd static/app && npm run demo) && python3 -m http.server 4178 -d static/app/demo-build & node scripts/record-demo.mjs
import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4178/';
const OUT = process.env.OUT || '/workspace/codegeist/media/raw';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: OUT, size: { width: 1280, height: 800 } } });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const W = (ms) => p.waitForTimeout(ms);
async function chrome(title, subtitle, narrow) {
  await p.evaluate(({ title, subtitle, narrow }) => {
    const h = document.createElement('div');
    h.style.cssText = 'position:sticky;top:0;z-index:50;background:#fff;border-bottom:1px solid #DCDFE4;padding:12px 24px;font:14px system-ui;display:flex;gap:12px;align-items:center';
    h.innerHTML = '<span style="background:#5E4DB2;color:#fff;border-radius:6px;padding:2px 8px;font-weight:700">Precedent</span><b>' + title + '</b><span style="color:#626F86">' + subtitle + '</span>';
    document.body.prepend(h);
    if (narrow) { const r = document.getElementById('root'); r.style.cssText = 'max-width:720px;margin:16px auto;border:1px solid #DCDFE4;border-radius:8px;padding:12px 16px;box-shadow:0 1px 3px rgba(9,30,66,.15)'; }
    const d = document.createElement('div'); d.id = 'cap';
    d.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:1040px;padding:12px 22px;background:rgba(23,43,77,.92);color:#fff;font:600 20px/1.35 system-ui,sans-serif;border-radius:12px;z-index:99999;text-align:center;display:none';
    document.body.appendChild(d);
  }, { title, subtitle, narrow });
}
const cap = (t) => p.evaluate((t) => { const d = document.getElementById('cap'); d.textContent = t; d.style.display = t ? 'block' : 'none'; }, t);
async function slide(html, ms) {
  await p.setContent('<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#1D1546,#5E4DB2);color:#fff;font-family:system-ui,sans-serif;text-align:center"><div style="max-width:980px">' + html + '</div></body>');
  await W(ms);
}
const smooth = (sel) => p.locator(sel).first().scrollIntoViewIfNeeded();

await slide('<div style="font-size:64px;font-weight:800">Precedent</div><div style="font-size:30px;margin-top:12px;opacity:.9">Decision memory for Jira</div><div style="font-size:22px;margin-top:36px;opacity:.85;line-height:1.5">Teams make decisions in comment threads, then forget them.<br/>Six months later someone re-opens the same debate — or ships against it.</div>', 6500);
await slide('<div style="font-size:30px;line-height:1.6">Precedent is a Forge app that<br/><b>① spots decisions hiding in Jira comments</b><br/><b>② surfaces related precedents on every issue</b><br/><b>③ keeps a searchable Decision Log with revisit dates</b><br/><b>④ gives Rovo agents & MCP clients the same memory</b></div><div style="margin-top:30px;font-size:18px;opacity:.75">Runs entirely on Atlassian: Forge functions + Forge hosted storage, no external services.</div>', 7000);

await p.goto(BASE + '?module=precedent-issue-panel'); await W(1500);
await chrome('PAY-14 · Partner webhooks fail silently when the endpoint times out', 'Jira issue panel (demo data)', true);
await cap('Open any Jira issue: Precedent reads the issue and its comments.'); await W(4500);
await cap('It found a decision made in a comment that nobody recorded — "we agreed to raise the timeout to 30 seconds".'); await W(5000);
await cap('And it surfaces related precedent from other work: the team already decided on a webhook retry policy.'); await smooth('.prec'); await W(5500);
await p.locator('.prec .card-head').first().click(); await W(2500);
await cap('Context in one glance: what was decided, why, what was rejected, and when to revisit.'); await W(5000);
await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await W(1000);
await cap('One click turns the comment into a structured decision record — the draft is pre-filled.'); 
await p.getByText('Capture as decision').first().click(); await W(3500);
await p.locator('input[placeholder="comma separated"]').fill('webhooks, timeouts, acme'); await W(800);
await p.locator('input[placeholder="team or person"]').fill('Integrations team'); await W(800);
await p.locator('textarea').nth(1).fill('Acme gateway cold-starts take up to 25s; 312 webhooks dropped last week.'); await W(1500);
await cap('Saving also posts a "Decision recorded" comment on the issue so everyone sees it.'); await W(2500);
await p.getByRole('button', { name: 'Record decision' }).click(); await W(3500);
await cap('Recorded as a decision on this issue — and the comment is no longer flagged.'); await W(5000);

await p.goto(BASE + '?module=precedent-decision-log'); await W(1200);
await chrome('Decision Log', 'Jira global page (demo data)', false);
await cap('The Decision Log: every decision across projects, with status, owners and revisit dates.'); await W(5500);
await cap('Search in plain words, not exact titles…'); 
await p.locator('.search').click(); await p.locator('.search').type('which flag system for rollouts', { delay: 45 }); await W(3500);
await cap('…the old LaunchDarkly decision shows as Superseded, pointing to the in-house flag service that replaced it.'); await W(6000);
await p.locator('.search').fill(''); await W(800);
await p.locator('.tabs button', { hasText: 'Due for revisit' }).click(); await W(1500);
await cap('Decisions with a revisit date come back for review automatically, so they don\'t go stale.'); await W(5500);

await slide('<div style="font-size:34px;font-weight:700">Rovo agent + MCP tools</div><div style="font-size:22px;line-height:1.6;margin-top:22px;text-align:left;display:inline-block">• <b>Precedent</b> Rovo agent: “Have we already decided how to handle webhook retries?”<br/>• Actions: find-precedents · issue-decisions · record-decision · revisit-due<br/>• Same actions exposed as a <b>rovo:mcp</b> server and a reusable <b>rovo:skill</b><br/>• A Jira comment trigger queues new decisions into the “Spotted in comments” inbox</div>', 9000);
await slide('<div style="font-size:52px;font-weight:800">Precedent</div><div style="font-size:24px;margin-top:14px">Stop re-litigating. Ship with the context you already have.</div><div style="font-size:18px;margin-top:30px;opacity:.8">Forge · Custom UI · Rovo agent · rovo:skill · rovo:mcp · Forge hosted storage<br/>github.com/pixelcraftslab/precedent · by Pixelcraft</div>', 6000);
await ctx.close(); await b.close();
console.log('errors', JSON.stringify(errors));
