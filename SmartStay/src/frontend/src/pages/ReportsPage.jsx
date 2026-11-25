import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useLoad } from '../hooks/useLoad';
import { reportApi } from '../services/adminApi';
import { Loading, ErrorMessage } from '../components/Feedback';
import './Admin.css';

export default function ReportsPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const propertyId = params.get('propertyId') || '';
  const [category, setCategory] = useState(propertyId ? 'listing' : 'platform');
  const [target, setTarget] = useState(propertyId), [subject, setSubject] = useState(''), [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState(''), [page, setPage] = useState(1);
  const result = useLoad(useCallback(() => reportApi.mine(page, token), [page, token]));
  async function submit(event) {
    event.preventDefault(); setError(''); setSuccess(''); setBusy(true);
    try {
      const saved = await reportApi.create({ category, propertyId: category === 'listing' ? target : undefined,
        targetUserId: category === 'account' ? target : undefined, subject, description }, token);
      setSuccess(`Report #${saved.report_id} submitted. You can follow its status below.`);
      setSubject(''); setDescription(''); setPage(1); result.reload();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">SMARTSTAY SUPPORT</span><h1>Report an issue</h1><p>Tell the administrators about a listing, an account, or a problem with the platform.</p></div></div>
    <form className="card form-card report-form" onSubmit={submit}>
      <fieldset disabled={busy}><label>Issue type<select value={category} onChange={e => { setCategory(e.target.value); setTarget(''); }}><option value="platform">Platform problem</option><option value="listing">Housing listing</option><option value="account">User account</option></select></label>
        {category !== 'platform' && <label>{category === 'listing' ? 'Listing ID' : 'User ID'}<input type="number" step="1" min="1" required value={target} onChange={e => setTarget(e.target.value)} /></label>}
        <label>Subject<input required minLength={5} maxLength={150} value={subject} onChange={e => setSubject(e.target.value)} /></label>
        <label>Describe the issue<textarea required rows={5} minLength={10} maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <p className="admin-hint">Include enough detail to investigate. Do not include passwords or payment details. Up to 10 reports per hour.</p>
        <ErrorMessage message={error} /><button className="button" disabled={busy || subject.trim().length < 5 || description.trim().length < 10}>{busy ? 'Submitting…' : 'Submit report'}</button>
      </fieldset>
    </form>
    {success && <p className="notice success" role="status">{success}</p>}
    <section className="report-history" aria-labelledby="report-history-title"><div className="admin-toolbar"><h2 id="report-history-title">My reports</h2><button className="button secondary small" onClick={result.reload}>Refresh</button></div>
      {result.loading ? <Loading /> : result.error ? <ErrorMessage message={result.error} /> : <>
        {!result.data.items.length && <p>You have no reports on this page.</p>}
        {result.data.items.map(item => <article className="card" key={item.report_id}><h3>#{item.report_id} {item.subject}</h3><p><span className="admin-status">{item.status}</span> · {new Date(item.created_at).toLocaleString()}</p><p className="admin-text">{item.description}</p>{item.resolution && <p className="admin-text"><strong>Administrator response: </strong>{item.resolution}</p>}</article>)}
        <div className="admin-pagination"><button className="button secondary small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page}</span><button className="button secondary small" disabled={!result.data.hasMore} onClick={() => setPage(page + 1)}>Next</button></div>
      </>}
    </section>
  </div>;
}
