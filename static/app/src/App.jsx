import React, { useEffect, useState, useCallback, useRef } from 'react';
import { invoke, view, router } from '@forge/bridge';

const STATUS_STYLE = { Accepted: 'ok', Proposed: 'info', Superseded: 'muted', Rejected: 'bad' };
export const Lozenge = ({ s }) => <span className={'loz loz-' + (STATUS_STYLE[s] || 'muted')}>{s}</span>;

function DecisionCard({ d, onUpdate, onSupersede, compact }) {
  const [open, setOpen] = useState(!compact);
  return (
    <div className={'card' + (d.status === 'Superseded' || d.status === 'Rejected' ? ' faded' : '')}>
      <div className="card-head" onClick={() => setOpen(!open)}>
        <span className="did">{d.id}</span><Lozenge s={d.status} /><span className="ctitle">{d.title}</span>
        <span className="date">{d.decidedOn}</span>
      </div>
      {open && (
        <div className="card-body">
          <p>{d.decision}</p>
          {d.rationale && <p className="sub"><b>Why:</b> {d.rationale}</p>}
          {d.alternatives && <p className="sub"><b>Considered:</b> {d.alternatives}</p>}
          <div className="meta">
            {d.issueKey && <a className="ilink" onClick={(e) => { e.stopPropagation(); router.open('/browse/' + d.issueKey); }}>{d.issueKey}</a>}
            {d.owner && <span>Owner: {d.owner}</span>}
            {d.revisitOn && <span>Revisit: {d.revisitOn}</span>}
            {d.supersedes && <span>Supersedes {d.supersedes}</span>}
            {d.supersededBy && <span className="warn">Superseded by {d.supersededBy}</span>}
            {(d.tags || []).map((t) => <span key={t} className="tag">{t}</span>)}
          </div>
          {onUpdate && d.status !== 'Superseded' && (
            <div className="actions">
              {d.status === 'Proposed' && <button className="btn sm" onClick={() => onUpdate(d.id, { status: 'Accepted' })}>Accept</button>}
              {d.status !== 'Rejected' && <button className="btn sm subtle" onClick={() => onUpdate(d.id, { status: 'Rejected' })}>Reject</button>}
              {onSupersede && <button className="btn sm subtle" onClick={() => onSupersede(d)}>Supersede…</button>}
              {d.revisitOn && <button className="btn sm subtle" onClick={() => onUpdate(d.id, { revisitOn: addMonths(6) })}>Reviewed — revisit in 6 mo</button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
const addMonths = (m) => { const d = new Date(); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };

function DecisionForm({ initial, onSave, onCancel, saving }) {
  const [f, setF] = useState({ title: '', decision: '', rationale: '', alternatives: '', status: 'Accepted', tags: '', owner: '', revisitOn: '', postComment: true, ...initial });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      {initial && initial.supersedes && <div className="banner">This decision will supersede <b>{initial.supersedes}</b>.</div>}
      {initial && initial.fromSentence && <div className="banner quote">“{initial.fromSentence}”</div>}
      <label>Title<input value={f.title} onChange={set('title')} required placeholder="e.g. Retry webhooks for up to 8 attempts" /></label>
      <label>Decision<textarea rows={2} value={f.decision} onChange={set('decision')} required /></label>
      <label>Why (rationale)<textarea rows={2} value={f.rationale} onChange={set('rationale')} /></label>
      <label>Alternatives considered<input value={f.alternatives} onChange={set('alternatives')} /></label>
      <div className="row">
        <label>Status<select value={f.status} onChange={set('status')}>{['Accepted', 'Proposed'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Owner<input value={f.owner} onChange={set('owner')} placeholder="team or person" /></label>
        <label>Revisit on<input type="date" value={f.revisitOn} onChange={set('revisitOn')} /></label>
      </div>
      <label>Tags<input value={f.tags} onChange={set('tags')} placeholder="comma separated" /></label>
      <label className="check"><input type="checkbox" checked={f.postComment} onChange={set('postComment')} /> Post a “Decision recorded” comment on the issue</label>
      <div className="actions"><button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Record decision'}</button><button type="button" className="btn subtle" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function IssuePanel({ issueKey }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const load = useCallback(() => invoke('getIssueView', { issueKey }).then(setData).catch((e) => setErr(String(e.message || e))), [issueKey]);
  useEffect(() => { load(); }, [load]);
  const save = async (f) => {
    setSaving(true);
    try { const d = await invoke('recordDecision', { ...f, issueKey }); setForm(null); await load();
      if (f.postComment) {
        // Make the new "📌 Decision recorded" comment show up in Jira's Activity feed without a manual reload.
        // view.refresh() re-fetches the issue page data in place (supported by Jira issue panel/action modules);
        // if the host can't refresh, fall back to a full reload of the page.
        setToast('Recorded ' + d.id + ' · comment posted to the issue');
        // A full reload is what reliably shows the new comment (it appeared only after a manual reload before),
        // so reload the page after a short moment that lets the Recorded toast be seen.
        setTimeout(async () => {
          try { await router.reload(); } catch (e) { try { await view.refresh(); } catch (e2) { /* standalone/demo */ } }
        }, 1500);
      } else setToast('Recorded ' + d.id); } catch (e) { setErr(String(e.message || e)); }
    setSaving(false); setTimeout(() => setToast(''), 3000);
  };
  const update = async (id, patch) => { await invoke('updateDecision', { id, patch }); load(); };
  if (err) return <div className="error">{err}</div>;
  if (!data) return <div className="loading"><span className="spin" /> Reading decisions…</div>;
  const { decisions, candidates, precedents } = data;
  return (
    <div className="panel">
      {toast && <div className="toast">✓ {toast}</div>}
      <div className="summary">
        <span><b>{decisions.length}</b> decision{decisions.length === 1 ? '' : 's'} here</span>
        <span className={candidates.length ? 'hl' : ''}><b>{candidates.length}</b> unrecorded in comments</span>
        <span><b>{precedents.length}</b> related precedent{precedents.length === 1 ? '' : 's'}</span>
        {!form && <button className="btn primary sm push" onClick={() => setForm({})}>+ Record decision</button>}
      </div>
      {form && <DecisionForm initial={form} saving={saving} onSave={save} onCancel={() => setForm(null)} />}
      {candidates.length > 0 && (
        <section>
          <h3>Spotted in comments, not yet recorded</h3>
          {candidates.map((c) => (
            <div className="cand" key={c.key}>
              <div className="quote">“{c.sentence}”</div>
              <div className="meta"><span>{c.author}</span><span>{(c.created || '').slice(0, 10)}</span></div>
              <div className="actions">
                <button className="btn sm primary" onClick={() => setForm({ ...c.draft, fromSentence: c.sentence, sourceCandidate: c.key })}>Capture as decision</button>
                <button className="btn sm subtle" onClick={async () => { await invoke('dismissCandidate', c); load(); }}>Not a decision</button>
              </div>
            </div>
          ))}
        </section>
      )}
      {decisions.length > 0 && (
        <section><h3>Decisions on this issue</h3>
          {decisions.map((d) => <DecisionCard key={d.id} d={d} onUpdate={update} onSupersede={(o) => setForm({ supersedes: o.id, title: o.title, tags: (o.tags || []).join(', ') })} />)}
        </section>
      )}
      <section>
        <h3>Related precedents from other work</h3>
        {precedents.length === 0 && <p className="empty">No related decisions yet. As your team records decisions, Precedent surfaces them here automatically.</p>}
        {precedents.map((p) => (
          <div key={p.decision.id} className="prec">
            <div className="why"><span className="bar"><span style={{ width: Math.min(100, Math.round(p.score * 160)) + '%' }} /></span>matched: {p.matched.join(', ')}</div>
            <DecisionCard d={p.decision} compact />
          </div>
        ))}
      </section>
    </div>
  );
}

function DecisionLog() {
  const [log, setLog] = useState(null);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => invoke('getLog').then(setLog);
  const latest = useRef({ q: '', status: '' });
  useEffect(() => { latest.current = { q, status }; }, [q, status]);
  useEffect(() => { load(); }, []);
  // Keep the counts fresh: a Decision Log tab left open (or restored from cache) must not show stale numbers
  // after decisions were recorded elsewhere, so reload on focus / when the tab becomes visible, and every 10 s while visible.
  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return;
      load();
      // also refresh active search results so they include newly recorded decisions
      const { q: cq, status: cs } = latest.current;
      if (cq || cs) invoke('searchDecisions', { query: cq, status: cs }).then(setResults);
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    const t = setInterval(refresh, 10000);
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('pageshow', refresh); document.removeEventListener('visibilitychange', refresh); clearInterval(t); };
  }, []);
  useEffect(() => {
    if (!q && !status) { setResults(null); return; }
    const t = setTimeout(() => invoke('searchDecisions', { query: q, status }).then(setResults), 250);
    return () => clearTimeout(t);
  }, [q, status]);
  const update = async (id, patch) => { await invoke('updateDecision', { id, patch }); load(); if (q || status) invoke('searchDecisions', { query: q, status }).then(setResults); };
  if (!log) return <div className="loading"><span className="spin" /> Loading decision log…</div>;
  const list = tab === 'due' ? log.due : results || log.decisions;
  return (
    <div className="page">
      <header className="phead">
        <div><h1>Decision Log</h1><p className="sub">Every decision your team made in Jira — searchable, linked to the work, never lost in a comment thread.</p></div>
      </header>
      <div className="stats">
        <div className="stat"><b>{log.total}</b><span>decisions</span></div>
        <div className="stat"><b>{log.counts.Accepted}</b><span>accepted</span></div>
        <div className="stat"><b>{log.counts.Superseded}</b><span>superseded</span></div>
        <div className={'stat' + (log.due.length ? ' alert' : '')}><b>{log.due.length}</b><span>due for revisit</span></div>
        <div className="stat"><b>{log.pending.length}</b><span>spotted in comments</span></div>
      </div>
      {log.total === 0 ? (
        <div className="emptybox">
          <h2>No decisions yet</h2>
          <p>Open any Jira issue and use the Precedent panel, ask the Precedent Rovo agent, or load clearly-labelled sample decisions to explore.</p>
          <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); await invoke('loadSample'); await load(); setBusy(false); }}>{busy ? 'Loading…' : 'Load sample decisions'}</button>
        </div>
      ) : (
        <>
          <div className="tabs">
            <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All decisions</button>
            <button className={tab === 'due' ? 'on' : ''} onClick={() => setTab('due')}>Due for revisit {log.due.length > 0 && <span className="count">{log.due.length}</span>}</button>
            <button className={tab === 'inbox' ? 'on' : ''} onClick={() => setTab('inbox')}>Spotted in comments {log.pending.length > 0 && <span className="count">{log.pending.length}</span>}</button>
            {log.hasSample && <button className="link push" onClick={async () => { await invoke('clearSample'); load(); }}>Remove sample data</button>}
          </div>
          {tab === 'all' && (
            <div className="filters">
              <input className="search" placeholder="Ask the log: e.g. “retry failed webhooks”, “which database for ledger”" value={q} onChange={(e) => setQ(e.target.value)} />
              {['', 'Accepted', 'Proposed', 'Superseded', 'Rejected'].map((s) => <button key={s} className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>{s || 'Any status'}</button>)}
            </div>
          )}
          {tab === 'inbox' ? (
            log.pending.length === 0 ? <p className="empty">Precedent watches new Jira comments for phrases like “we decided…” or “let's go with…”. Nothing waiting right now.</p> :
            log.pending.map((c) => <div className="cand" key={c.key}><div className="quote">“{c.sentence}”</div><div className="meta"><a className="ilink" onClick={() => router.open('/browse/' + c.issueKey)}>{c.issueKey}</a><span>{c.author}</span><span>{(c.created || '').slice(0, 10)}</span></div></div>)
          ) : (
            <div className="list">
              {list.length === 0 && <p className="empty">{tab === 'due' ? 'Nothing is due for revisit. 🎉' : 'No matching decisions.'}</p>}
              {list.map((d) => <div key={d.id}>{d.score ? <div className="why">relevance {d.score} · matched: {(d.matched || []).join(', ')}</div> : null}<DecisionCard d={d} compact={tab === 'all'} onUpdate={update} /></div>)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  const [ctx, setCtx] = useState(null);
  useEffect(() => { view.getContext().then(setCtx); }, []);
  if (!ctx) return <div className="loading"><span className="spin" /></div>;
  if (ctx.moduleKey === 'precedent-decision-log') return <DecisionLog />;
  return <IssuePanel issueKey={ctx.extension && ctx.extension.issue && ctx.extension.issue.key} />;
}
