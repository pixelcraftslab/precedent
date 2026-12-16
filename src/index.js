import Resolver from '@forge/resolver';
import * as svc from './service';
import * as store from './store';

// ---------- Custom UI resolver ----------
const resolver = new Resolver();
resolver.define('getIssueView', ({ payload, context }) => svc.getIssueView(payload.issueKey || context.extension.issue.key));
resolver.define('recordDecision', ({ payload, context }) => svc.recordDecision(payload, { accountId: context.accountId }));
resolver.define('updateDecision', ({ payload }) => svc.updateDecision(payload.id, payload.patch || {}));
resolver.define('dismissCandidate', ({ payload }) => svc.dismissCandidate(payload));
resolver.define('searchDecisions', ({ payload }) => svc.searchDecisions(payload));
resolver.define('getLog', () => svc.getLog());
resolver.define('loadSample', () => svc.loadSample());
resolver.define('clearSample', () => svc.clearSample());
export const handler = resolver.getDefinitions();

// ---------- Rovo actions (also exposed as MCP tools and skill tools) ----------
const issueFrom = (p) => p.issueKey || (p.context && p.context.jira && p.context.jira.issueKey) || '';

export async function findPrecedents(payload) {
  const query = payload.query || '';
  const res = await svc.searchDecisions({ query, status: payload.status || '' });
  if (!res.length) return 'No recorded decisions match "' + query + '".';
  return res.slice(0, 8).map((d) => svc.summarizeDecision(d) + (d.supersededBy ? ' → superseded by ' + d.supersededBy : '') + (d.score ? ' (relevance ' + d.score + ')' : '')).join('\n');
}

export async function issueDecisions(payload) {
  const key = issueFrom(payload);
  if (!key) return 'Tell me which Jira issue (e.g. PAY-12).';
  const v = await svc.getIssueView(key);
  const lines = ['Issue ' + v.issue.key + ': ' + v.issue.summary];
  lines.push('Recorded decisions: ' + (v.decisions.length ? '' : 'none'));
  v.decisions.forEach((d) => lines.push('- ' + svc.summarizeDecision(d)));
  lines.push('Unrecorded decisions found in comments: ' + (v.candidates.length ? '' : 'none'));
  v.candidates.forEach((c) => lines.push('- "' + c.sentence + '" — ' + (c.author || 'someone') + ' (suggested title: ' + c.draft.title + ')'));
  lines.push('Related precedents elsewhere: ' + (v.precedents.length ? '' : 'none'));
  v.precedents.forEach((p) => lines.push('- ' + svc.summarizeDecision(p.decision) + ' [matched: ' + p.matched.join(', ') + ']'));
  return lines.join('\n');
}

export async function recordDecisionAction(payload) {
  const d = await svc.recordDecision({ ...payload, issueKey: issueFrom(payload), postComment: payload.postComment !== false }, { accountId: payload.context && payload.context.accountId });
  return 'Recorded ' + d.id + ': ' + d.title + (d.issueKey ? ' on ' + d.issueKey : '') + (d.supersedes ? ' (supersedes ' + d.supersedes + ')' : '');
}

export async function revisitDue() {
  const log = await svc.getLog();
  if (!log.due.length) return 'No decisions are due for revisit.';
  return log.due.map((d) => '- ' + svc.summarizeDecision(d) + ' · revisit was due ' + d.revisitOn).join('\n');
}

// ---------- Product trigger ----------
export async function commentTrigger(event) {
  await svc.onComment(event);
}

// ---------- Web trigger for automated seeding / self-test (token protected) ----------
export async function adminTrigger(req) {
  const token = (req.queryParameters && req.queryParameters.token && req.queryParameters.token[0]) || '';
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) return { statusCode: 403, body: 'forbidden' };
  const op = req.queryParameters.op && req.queryParameters.op[0];
  const body = req.body ? JSON.parse(req.body) : {};
  let out;
  try {
    if (op === 'seed') out = await Promise.all([]).then(async () => { const r = []; for (const d of body.decisions || []) r.push(await svc.recordDecision(d, { asApp: true })); return r.map((d) => d.id); });
    else if (op === 'sample') out = await svc.loadSample();
    else if (op === 'log') out = await svc.getLog();
    else if (op === 'issue') out = await svc.getIssueView(body.issueKey, { asApp: true });
    else if (op === 'search') out = await svc.searchDecisions(body);
    else if (op === 'delete') out = await svc.deleteDecision(body.id, { deleteComment: !!body.deleteComment });
    else if (op === 'patch') out = await svc.patchDecision(body.id, body.patch || {});
    else if (op === 'comments') out = (await svc.fetchIssue(body.issueKey, { asApp: true })).comments.map((c) => ({ id: c.id, text: c.text.slice(0, 120) }));
    else if (op === 'counter') { await store.setCounter(body.value); out = { counter: body.value }; }
    else if (op === 'wipe') { const all = await store.listDecisions(); for (const d of all) await store.deleteDecision(d.id); out = { removed: all.length }; }
    else out = { ok: true };
    return { statusCode: 200, headers: { 'Content-Type': ['application/json'] }, body: JSON.stringify(out) };
  } catch (e) {
    return { statusCode: 500, body: String(e && e.message) };
  }
}
