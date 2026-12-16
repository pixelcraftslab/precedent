// Builds the final Codegeist demo video from the real Jira walkthrough footage.
// node scripts/build-final-video.mjs   (needs ffmpeg + chrome + playwright-core)
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const RAW = process.env.RAW || '/workspace/codegeist/media/raw/jira-walkthrough-2.mp4';
const W = '/workspace/codegeist/media/work/finalcut';
const OUT = process.env.OUT || '/workspace/codegeist/media/precedent-final.mp4';
fs.mkdirSync(W, { recursive: true });
const FONT = "'Noto Sans','Roboto','DejaVu Sans',sans-serif";

// ---------- cards & captions rendered with Chrome ----------
const bg = 'background:linear-gradient(135deg,#1D1546,#5E4DB2);';
const cards = {
  title: '<div style="font-size:110px;font-weight:800;letter-spacing:-2px">Precedent</div><div style="font-size:48px;margin-top:18px;opacity:.95">Decision memory for Jira</div><div style="font-size:30px;margin-top:70px;opacity:.8">by Pixelcraft · Atlassian Forge · Rovo agent · MCP · Codegeist 2026</div>',
  problem: '<div style="font-size:54px;font-weight:800;margin-bottom:34px">Teams decide in comment threads… then forget.</div>'
    + '<div style="display:inline-block;text-align:left;font-size:30px;line-height:1.5">'
    + '<div style="background:rgba(255,255,255,.14);border-radius:14px;padding:14px 22px;margin:10px 0">“We agreed to raise the webhook timeout to 30 seconds because their gateway cold-starts.”<br><span style="opacity:.65;font-size:22px">PAY-1 · Dec 10</span></div>'
    + '<div style="background:rgba(255,255,255,.14);border-radius:14px;padding:14px 22px;margin:10px 0 10px 80px">“Let’s go with Postgres, same as the ledger.”<br><span style="opacity:.65;font-size:22px">PAY-3 · Dec 11</span></div>'
    + '<div style="background:rgba(255,205,60,.95);color:#2b2100;border-radius:14px;padding:14px 22px;margin:22px 0 0 0;font-weight:700">Six months later: “Wait — didn’t we already decide this?”</div></div>',
  what: '<div style="font-size:52px;font-weight:800;margin-bottom:34px">Precedent gives every issue its decision history</div>'
    + '<div style="display:inline-block;text-align:left;font-size:38px;line-height:1.65">① Spots decisions hiding in comments<br>② Captures them in one click — with rationale<br>③ Surfaces related precedent on every issue<br>④ Keeps a searchable Decision Log with revisit dates</div>'
    + '<div style="font-size:26px;margin-top:36px;opacity:.8">100% on Atlassian: Forge functions + Forge hosted storage · no external services</div>',
  rovo: '<div style="font-size:54px;font-weight:800;margin-bottom:30px">Same memory for AI agents</div>'
    + '<div style="display:inline-block;text-align:left;font-size:34px;line-height:1.65">• <b>Precedent</b> Rovo agent — answers “did we already decide…?” and records decisions<br>• 4 Forge actions: find-precedents · issue-decisions · record-decision · revisit-due<br>• Reusable <b>rovo:skill</b> any agent can load<br>• The same actions exposed as a <b>rovo:mcp</b> server for MCP clients<br>• Comment trigger keeps the “Spotted in comments” inbox current</div>',
  close: '<div style="font-size:84px;font-weight:800">Precedent</div><div style="font-size:42px;margin-top:14px">Stop re-litigating. Ship with the context you already have.</div>'
    + '<div style="font-size:34px;margin-top:60px;background:rgba(255,255,255,.14);display:inline-block;padding:16px 34px;border-radius:14px">github.com/pixelcraftslab/precedent</div>'
    + '<div style="font-size:26px;margin-top:40px;opacity:.85">Forge · Jira issue panel + global page · Rovo agent · rovo:skill · rovo:mcp · Forge hosted storage<br>Built by Pixelcraft · swbt0r8x@mail.grokbot.com</div>',
};
const captionsText = {
  s1: 'Open any Jira issue — Precedent lives under  View app actions → Precedent',
  s2a: 'It spots a decision buried in a comment that was never recorded…',
  s2b: '…and surfaces related precedent from other work (DEC-2)',
  s3a: 'One click turns the comment into a pre-filled decision record',
  s3b: 'Record it — Precedent also posts a <span style="font-family:\'Noto Color Emoji\'">📌</span> comment on the issue',
  s4a: 'The page refreshes itself — no manual reload',
  s4b: 'The decision is on the issue and the 📌 comment shows in Activity',
  s5: 'Decision Log: every decision across projects, with status and revisit dates',
  s6a: 'Search in plain words, not exact titles…',
  s6b: '…it finds the superseded decision and the one that replaced it',
  s7: 'Decisions past their revisit date come back for review',
  s8: 'Decisions found in new comments wait in the “Spotted in comments” inbox',
  r1: 'Ask Rovo → pick the Precedent agent',
  r2: 'Ask in plain language: “Have we already decided how to handle webhook retries?”',
  r3: 'The agent calls Precedent’s find-precedents action (sped up)',
  r4: 'It answers from the team’s own log — citing DEC-2 and DEC-11',
  e1: 'The new decision (DEC-11) is already in the log — nothing lost in a comment thread',
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [k, html] of Object.entries(cards)) {
  await pg.setContent('<body style="margin:0;width:1920px;height:1080px;display:flex;align-items:center;justify-content:center;' + bg + 'color:#fff;font-family:' + FONT + ';text-align:center"><div style="max-width:1560px">' + html + '</div></body>');
  await pg.screenshot({ path: W + '/card-' + k + '.png' });
}
for (const [k, t] of Object.entries(captionsText)) {
  await pg.setContent('<body style="margin:0;width:1920px;height:1080px;background:transparent;font-family:' + FONT + '"><div style="position:absolute;left:0;bottom:0;width:1920px;height:120px;display:flex;align-items:center;justify-content:center"><div style="max-width:1780px;color:#fff;font-size:38px;font-weight:600;line-height:1.25;text-align:center">' + t + '</div></div></body>');
  await pg.screenshot({ path: W + '/cap-' + k + '.png', omitBackground: true });
}
await b.close();

// ---------- segments ----------
const FULL = '1920:960:0:60';
const P1 = '1200:600:280:380';   // issue panel (zoom 1.7x)
const P2 = '1440:720:200:300';   // form / record
const LOG = '1500:750:170:215';  // decision log (zoom 1.28x)
const RV1 = '1120:560:800:30';   // rovo panel top
const RV2 = '1120:560:800:215';  // rovo answer
// {ss,to,speed,hold,crop,caps:[[key,from,to]]}  from/to are output seconds
const segs = [
  { card: 'title', dur: 5 },
  { card: 'problem', dur: 9 },
  { card: 'what', dur: 8 },
  { ss: 26, to: 41, speed: 1.5, crop: FULL, caps: [['s1', 0.5, 9.8]] },
  { ss: 41.5, to: 48.5, speed: 1, hold: 1, crop: P1, caps: [['s2a', 0.3, 4], ['s2b', 4, 8]] },
  { ss: 47.5, to: 58, speed: 1, crop: P2, caps: [['s3a', 0.3, 5], ['s3b', 5, 10.5]] },
  { ss: 58, to: 66, speed: 1, hold: 1, crop: P1, caps: [['s4a', 0.3, 3], ['s4b', 3, 9]] },
  { ss: 67, to: 73, speed: 1, hold: 1, crop: LOG, caps: [['s5', 0.3, 7]] },
  { ss: 90.3, to: 95.3, speed: 1, hold: 3, crop: LOG, caps: [['s6a', 0.3, 4], ['s6b', 4, 8]] },
  { ss: 97, to: 99.9, speed: 0.8, hold: 1.5, crop: LOG, caps: [['s7', 0.2, 5]] },
  { ss: 100.5, to: 103.5, speed: 0.8, hold: 1.8, crop: LOG, caps: [['s8', 0.2, 5.5]] },
  { ss: 106, to: 137, speed: 3, hold: 0.5, crop: RV1, caps: [['r1', 0.3, 10.5]] },
  { ss: 137, to: 146, speed: 1.4, crop: RV1, caps: [['r2', 0.3, 6.4]] },
  { ss: 146, to: 155, speed: 4, hold: 0.3, crop: RV1, caps: [['r3', 0.2, 2.5]] },
  { ss: 155, to: 159.4, speed: 1, hold: 4, crop: RV2, caps: [['r4', 0.3, 8.4]] },
  { card: 'rovo', dur: 9 },
  { ss: 165.5, to: 170, speed: 1, hold: 2.5, crop: LOG, caps: [['e1', 0.3, 7]] },
  { card: 'close', dur: 8 },
];
const sh = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const list = [];
let total = 0;
segs.forEach((s, i) => {
  const f = W + '/seg' + String(i).padStart(2, '0') + '.mp4';
  let dur;
  if (s.card) {
    dur = s.dur;
    sh(['-loop', '1', '-framerate', '30', '-t', String(dur), '-i', W + '/card-' + s.card + '.png',
      '-vf', 'fade=t=in:st=0:d=0.4:color=0x172B4D,fade=t=out:st=' + (dur - 0.4) + ':d=0.4:color=0x172B4D,format=yuv420p', '-r', '30', '-c:v', 'libx264', '-crf', '18', '-an', f]);
  } else {
    const hold = s.hold || 0;
    dur = (s.to - s.ss) / s.speed + hold;
    const args = ['-ss', String(s.ss), '-t', String(s.to - s.ss), '-i', RAW];
    s.caps.forEach(([k]) => args.push('-loop', '1', '-framerate', '30', '-t', String(dur + 1), '-i', W + '/cap-' + k + '.png'));
    let fc = '[0:v]crop=' + s.crop + ',scale=1920:960:flags=lanczos,pad=1920:1080:0:0:color=0x172B4D,setpts=(PTS-STARTPTS)/' + s.speed + ',fps=30' + (hold ? ',tpad=stop_mode=clone:stop_duration=' + hold : '') + '[v0]';
    s.caps.forEach(([k, a, bb], j) => { fc += ';[v' + j + '][' + (j + 1) + ':v]overlay=0:0:enable=\'gte(t,' + a + ')*lt(t,' + bb + ')\'[v' + (j + 1) + ']'; });
    fc += ';[v' + s.caps.length + ']fade=t=in:st=0:d=0.25:color=0x172B4D,fade=t=out:st=' + (dur - 0.25) + ':d=0.25:color=0x172B4D,format=yuv420p[o]';
    sh([...args, '-filter_complex', fc, '-map', '[o]', '-t', String(dur), '-r', '30', '-c:v', 'libx264', '-crf', '18', '-an', f]);
  }
  total += dur; list.push(f);
  console.log('seg', i, f.split('/').pop(), dur.toFixed(1) + 's');
});
fs.writeFileSync(W + '/list.txt', list.map((f) => "file '" + f + "'").join('\n'));
sh(['-f', 'concat', '-safe', '0', '-i', W + '/list.txt', '-c', 'copy', W + '/silent.mp4']);
// quiet generated ambient pad (royalty-free: synthesised here)
sh(['-f', 'lavfi', '-i', 'sine=f=110:r=44100', '-f', 'lavfi', '-i', 'sine=f=165:r=44100', '-f', 'lavfi', '-i', 'sine=f=220:r=44100', '-f', 'lavfi', '-i', 'sine=f=277.18:r=44100', '-f', 'lavfi', '-i', 'sine=f=329.63:r=44100',
  '-filter_complex', '[0][1][2][3][4]amix=inputs=5:normalize=0,tremolo=f=0.12:d=0.5,lowpass=f=900,volume=0.05,afade=t=in:st=0:d=3,afade=t=out:st=' + (total - 4) + ':d=4[a]',
  '-map', '[a]', '-t', String(total), W + '/music.wav']);
fs.copyFileSync(W + '/silent.mp4', OUT.replace('.mp4', '-nomusic.mp4'));
sh(['-i', W + '/silent.mp4', '-i', W + '/music.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', OUT]);
console.log('TOTAL', total.toFixed(1), OUT);
