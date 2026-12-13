// Standalone demo bridge: same logic as the Forge backend (src/core.js), in-memory storage.
import { rankDecisions, detectDecisionSentences, draftFromSentence, isRevisitDue } from '../../../src/core.js';
import { SAMPLE_DECISIONS } from '../../../src/sample.js';

const params = new URLSearchParams(location.search);
const moduleKey = params.get('module') || 'precedent-issue-panel';
let n = 0;
let decisions = [];
const dismissed = new Set();
const issues = {
  'PAY-14': { key: 'PAY-14', summary: 'Partner webhooks fail silently when the endpoint times out', status: 'In Progress', projectKey: 'PAY',
    description: 'Acme reports missing refund notifications. Our webhook sender gives up after the first timeout and nobody is alerted. Need retry policy and visibility.',
    comments: [
      { id: '10021', author: 'Mara (Integrations)', created: '2026-12-09T10:12:00Z', text: 'Looked at the logs: 312 webhooks dropped last week, all timeouts over 10s.' },
      { id: '10022', author: 'Dev (Platform)', created: '2026-12-10T15:40:00Z', text: 'Synced with Acme on the call. We agreed to raise the webhook timeout to 30 seconds because their gateway cold-starts. Also need a dashboard.' },
    ] },
};
const today = new Date().toISOString().slice(0, 10);
function rec(input) {
  const d = { ...input, id: 'DEC-' + ++n, tags: Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(',').map((t) => t.trim()).filter(Boolean), status: input.status || 'Accepted', decidedOn: input.decidedOn || today, createdAt: new Date().toISOString() };
  if (d.issueKey && issues[d.issueKey]) { d.issueSummary = issues[d.issueKey].summary; d.projectKey = 'PAY'; }
  if (d.supersedes) { const o = decisions.find((x) => x.id === d.supersedes); if (o) { o.status = 'Superseded'; o.supersededBy = d.id; } }
  decisions.push(d);
  if (d.postComment && issues[d.issueKey]) issues[d.issueKey].comments.push({ id: 'c' + n, author: 'You', created: new Date().toISOString(), text: '📌 Decision recorded (' + d.id + '): ' + d.title });
  return d;
}
let flags = '';
for (const s of SAMPLE_DECISIONS) { const d = rec({ ...s, sample: true, supersedes: s.title.startsWith('In-house') ? flags : '' }); if (s.title.startsWith('Feature flags via')) flags = d.id; }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const handlers = {
  getIssueView: ({ issueKey }) => {
    const i = issues[issueKey || 'PAY-14'];
    const from = new Set(decisions.map((d) => d.sourceCandidate).filter(Boolean));
    const candidates = [];
    for (const c of i.comments) { if (c.text.startsWith('📌')) continue; detectDecisionSentences(c.text).forEach((sentence, idx) => { const key = 'candidate:' + i.key + ':' + c.id + ':' + idx; if (!dismissed.has(key) && !from.has(key)) candidates.push({ key, issueKey: i.key, commentId: c.id, author: c.author, created: c.created, sentence, draft: draftFromSentence(sentence) }); }); }
    return { issue: { key: i.key, summary: i.summary, status: i.status, projectKey: 'PAY' }, decisions: decisions.filter((d) => d.issueKey === i.key), candidates, precedents: rankDecisions(i.summary + ' ' + i.summary + ' ' + i.description, decisions, { excludeIssueKey: i.key }) };
  },
  recordDecision: (p) => rec(p),
  updateDecision: ({ id, patch }) => { const d = decisions.find((x) => x.id === id); Object.assign(d, patch); return d; },
  dismissCandidate: (c) => { dismissed.add(c.key); return { ok: true }; },
  searchDecisions: ({ query, status }) => { let all = decisions.filter((d) => !status || d.status === status); return query ? rankDecisions(query, all, { limit: 20, minScore: 0.05 }).map((r) => ({ ...r.decision, score: r.score, matched: r.matched })) : [...all].sort((a, b) => b.decidedOn.localeCompare(a.decidedOn)); },
  getLog: () => { const s = [...decisions].sort((a, b) => b.decidedOn.localeCompare(a.decidedOn)); const counts = {}; for (const k of ['Proposed', 'Accepted', 'Superseded', 'Rejected']) counts[k] = decisions.filter((d) => d.status === k).length; return { decisions: s, due: s.filter((d) => isRevisitDue(d)), pending: [], counts, total: decisions.length, hasSample: true }; },
  loadSample: () => ({ added: 0 }),
  clearSample: () => { const r = decisions.filter((d) => d.sample).length; decisions = decisions.filter((d) => !d.sample); return { removed: r }; },
};
export const invoke = async (name, payload = {}) => { await wait(250); return JSON.parse(JSON.stringify(handlers[name](payload))); };
export const view = { getContext: async () => ({ moduleKey, extension: { issue: { key: 'PAY-14' } }, siteUrl: '' }), theme: { enable: async () => {} } };
export const router = { open: async () => {}, navigate: async () => {} };
