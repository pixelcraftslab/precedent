// Persistence on Forge hosted storage (KVS). Data never leaves Atlassian.
import { kvs, WhereConditions } from '@forge/kvs';

const DEC = 'decision:';
const CAND = 'candidate:';
const META = 'meta:counter';

export async function nextId() {
  const n = ((await kvs.get(META)) || 0) + 1;
  await kvs.set(META, n);
  return 'DEC-' + n;
}

async function listByPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    for (const r of page.results) out.push(r.value);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

export const listDecisions = () => listByPrefix(DEC);
export const getDecision = (id) => kvs.get(DEC + id);
export const putDecision = (d) => kvs.set(DEC + d.id, d);
export const deleteDecision = (id) => kvs.delete(DEC + id);

export const listCandidates = () => listByPrefix(CAND);
export const candidateKey = (issueKey, commentId, idx) => CAND + issueKey + ':' + commentId + ':' + idx;
export const getCandidate = (k) => kvs.get(k);
export const putCandidate = (c) => kvs.set(c.key, c);

export const setCounter = (n) => kvs.set(META, n);
