import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useLoad } from '../hooks/useLoad';
import { ErrorMessage, Loading } from '../components/Feedback';
import { adminApi } from '../services/adminApi';
import './Admin.css';

const labels = { overview: 'Overview', users: 'Users', listings: 'Listings', reports: 'Reported issues', activity: 'Activity' };
const statuses = {
  users: ['active', 'suspended', 'deleted'],
  listings: ['draft', 'available', 'unavailable', 'removed_by_admin', 'deleted'],
  reports: ['open', 'investigating', 'resolved', 'dismissed'],
};
const human = value => String(value ?? '—').replaceAll('_', ' ');
const date = value => value ? new Date(value).toLocaleString() : '—';
export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const section = Object.hasOwn(labels, params.get('tab')) ? params.get('tab') : 'overview';
  return <div className="page admin-page">
    <div className="page-heading"><div><span className="eyebrow">PLATFORM ADMINISTRATION</span><h1>Admin Dashboard</h1><p>Review activity, manage accounts, and keep SmartStay listings safe.</p></div></div>
    <nav className="admin-tabs" aria-label="Administration sections">
      {Object.entries(labels).map(([key, label]) => <button key={key} className={key === section ? 'active' : ''}
        aria-current={key === section ? 'page' : undefined} onClick={() => setParams({ tab: key })}>{label}</button>)}
    </nav>
    {section === 'overview' ? <Overview /> : <Records key={section} section={section} initialUser={params.get('userId') || ''} />}
  </div>;
}
function Overview() {
  const { token } = useAuth();
  const result = useLoad(useCallback(() => adminApi.overview(token), [token]));
  const d = result.data;
  return <section aria-label="Platform overview"><div className="admin-toolbar"><h2>Platform operations</h2><button className="button secondary small" onClick={result.reload}>Refresh</button></div>
    {result.loading ? <Loading /> : result.error ? <ErrorMessage message={result.error} /> : <>
      <div className="admin-metrics">{[
        ['Registered users', d.total_users], ['Active accounts', d.active_users], ['Suspended accounts', d.suspended_users],
        ['Users signed in in 7 days', d.recent_logins], ['Listings excluding deleted', d.total_listings], ['Available listings', d.available_listings],
        ['Removed listings', d.removed_listings], ['Open investigations', d.pending_reports], ['Conversations', d.total_conversations], ['Messages', d.total_messages],
      ].map(([name, value]) => <div className="card" key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
      <div className="card admin-health"><h2>Service status</h2><p>API responding · Database {d.database} · Query {d.database_ms} ms</p><p>API uptime: {Math.floor(d.uptime_seconds / 60)} minutes</p><p>Last moderation: {date(d.last_moderation_at)}</p><p>Checked: {date(d.checked_at)}</p></div>
    </>}
  </section>;
}
function Records({ section, initialUser }) {
  const { token, user } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [userId, setUserId] = useState(initialUser);
  const [filters, setFilters] = useState({ page: 1, userId: initialUser });
  const result = useLoad(useCallback(() => adminApi.list(section, filters, token), [section, filters, token]));
  const [detail, setDetail] = useState(null), [selection, setSelection] = useState(null), [detailSection, setDetailSection] = useState(section);
  const [detailBusy, setDetailBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false), [reason, setReason] = useState('');
  const detailDialog = useRef(null), actionDialog = useRef(null), requestId = useRef(0);
  useEffect(() => () => { requestId.current++; }, []);
  async function inspect(item, type = section) {
    const current = ++requestId.current;
    setDetail(null); setDetailSection(type); setError(''); setDetailBusy(true); detailDialog.current.showModal();
    try {
      const data = await adminApi.detail(type, type === 'users' ? item.user_id : item.property_id, token);
      if (current === requestId.current) setDetail(data);
    } catch (e) { if (current === requestId.current) setError(e.message); }
    finally { if (current === requestId.current) setDetailBusy(false); }
  }
  function confirm(item, nextStatus) {
    setSelection({ item, nextStatus }); setReason(''); setError(''); setSuccess(''); actionDialog.current.showModal();
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const { item, nextStatus } = selection;
      const id = section === 'users' ? item.user_id : section === 'listings' ? item.property_id : item.report_id;
      await adminApi.update(section, id, { status: nextStatus, expectedStatus: item.account_status ?? item.listing_status ?? item.status,
        reason, resolution: reason }, token);
      actionDialog.current.close(); setSelection(null); setSuccess('Change saved and recorded in the moderation log.'); result.reload();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const items = result.data?.items || [];
  return <section aria-label={labels[section]}>
    <form className="admin-filters" onSubmit={event => { event.preventDefault(); setFilters({ page: 1, q: search.trim(), status, userId }); setSuccess(''); }}>
      {section === 'activity' ? <label>User ID<input value={userId} type="number" min="1" step="1" placeholder="All users" onChange={e => setUserId(e.target.value)} /></label> : <>
        <label>Search<input value={search} maxLength={100} placeholder={section === 'users' ? 'Name or email' : section === 'listings' ? 'Title or city' : 'Subject or description'} onChange={e => setSearch(e.target.value)} /></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{statuses[section].map(s => <option key={s} value={s}>{human(s)}</option>)}</select></label>
      </>}
      <button className="button" type="submit">Apply filters</button><button className="button secondary" type="button" onClick={result.reload}>Refresh</button>
    </form>
    {section === 'activity' && <p className="admin-hint">Shows account creation, each user’s latest successful login, listing creation, message metadata, reports, and moderation actions. Private message text is excluded.</p>}
    {success && <p className="notice success" role="status">{success}</p>}
    {result.loading ? <Loading /> : result.error ? <ErrorMessage message={result.error} /> : <>
      {!items.length ? <div className="empty"><h2>No {labels[section].toLowerCase()} found</h2><p>Try different filters.</p></div> : <div className="admin-table-wrap"><table className="admin-table">
        <caption className="sr-only">{labels[section]}</caption>
        <thead><tr>{(section === 'users' ? ['User', 'Role', 'Status', 'Last login', 'Actions'] : section === 'listings' ? ['Listing', 'Owner', 'Status', 'Updated', 'Actions'] : section === 'reports' ? ['Report', 'Details', 'Status', 'Investigation', 'Actions'] : ['Time', 'User', 'Event', 'Details']).map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{items.map(item => section === 'users' ? <tr key={item.user_id}>
          <td><strong>{item.first_name} {item.last_name}</strong><small>#{item.user_id} · {item.email}</small></td><td>{item.role}</td><td><span className="admin-status">{human(item.account_status)}</span></td><td>{date(item.last_login_at)}</td>
          <td className="admin-actions"><button className="button secondary small" onClick={() => inspect(item)}>Details</button>
            {item.role !== 'admin' && String(item.user_id) !== user.id && item.account_status !== 'deleted' && <button className="button secondary small" onClick={() => confirm(item, item.account_status === 'active' ? 'suspended' : 'active')}>{item.account_status === 'active' ? 'Suspend' : 'Reactivate'}</button>}
          </td></tr> : section === 'listings' ? <tr key={item.property_id}>
          <td><strong>{item.title}</strong><small>#{item.property_id} · {item.city} · ${Number(item.monthly_rent).toLocaleString()}/month</small></td><td>{item.owner_name}<small>User #{item.owner_id}</small></td><td><span className="admin-status">{human(item.listing_status)}</span></td><td>{date(item.updated_at)}</td>
          <td className="admin-actions"><button className="button secondary small" onClick={() => inspect(item)}>Review</button>{item.listing_status !== 'deleted' && <button className="button secondary small" onClick={() => confirm(item, item.listing_status === 'removed_by_admin' ? 'draft' : 'removed_by_admin')}>{item.listing_status === 'removed_by_admin' ? 'Restore to draft' : 'Remove'}</button>}</td>
        </tr> : section === 'reports' ? <tr key={item.report_id}>
          <td><strong>#{item.report_id} {item.subject}</strong><small>{item.category} · {item.reporter_name} (#{item.reporter_id})</small><small>{date(item.created_at)}</small></td>
          <td><p className="admin-text">{item.description}</p>{item.property_id && <p>Listing #{item.property_id}: {item.property_title}</p>}{item.target_user_id && <p>User #{item.target_user_id}: {item.target_user_name}</p>}</td>
          <td>{human(item.status)}</td><td><p className="admin-text">{item.resolution || 'No investigation note yet.'}</p>{item.reviewed_by && <small>Reviewed by user #{item.reviewed_by}</small>}</td>
          <td className="admin-actions">{REPORT_ACTIONS.filter(([value]) => value !== item.status).map(([value, label]) => <button className="button secondary small" key={value} onClick={() => confirm(item, value)}>{label}</button>)}
            {item.property_id && <button className="button secondary small" onClick={() => inspect(item, 'listings')}>Review listing</button>}
            {item.target_user_id && <button className="button secondary small" onClick={() => inspect({ user_id: item.target_user_id }, 'users')}>Review user</button>}
          </td>
        </tr> : <tr key={`${item.event_type}-${item.event_id}`}><td>{date(item.occurred_at)}</td><td>{item.actor_name}<small>User #{item.actor_id}</small></td><td>{human(item.event_type)}</td><td className="admin-text">{item.summary}<small>Target #{item.target_id}</small></td></tr>)}</tbody>
      </table></div>}
      <div className="admin-pagination"><button className="button secondary small" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button><span>Page {result.data.page}</span><button className="button secondary small" disabled={!result.data.hasMore} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button></div>
    </>}
    <dialog className="admin-dialog" ref={detailDialog} aria-labelledby="admin-detail-title" onClose={() => { requestId.current++; }}>
      <h2 id="admin-detail-title">{detailSection === 'users' ? 'User details' : 'Listing review'}</h2>
      {detailBusy ? <Loading /> : detail && <Details section={detailSection} data={detail} token={token} />}
      <ErrorMessage message={error} /><div className="form-actions"><button className="button secondary" onClick={() => detailDialog.current.close()}>Close</button></div>
    </dialog>
    <dialog className="admin-dialog" ref={actionDialog} aria-labelledby="admin-action-title" onCancel={e => { if (busy) e.preventDefault(); }}>
      <form onSubmit={submit}><h2 id="admin-action-title">Confirm {human(selection?.nextStatus)}</h2>
        <p>{section === 'users' ? `Account #${selection?.item.user_id}` : section === 'listings' ? selection?.item.title : `Report #${selection?.item.report_id}`}</p>
        {selection?.nextStatus === 'suspended' && <p>The user’s existing session will stop working immediately.</p>}
        {selection?.nextStatus === 'draft' && <p>The owner must review and publish this listing again before it appears in public search.</p>}
        <label>{section === 'reports' ? 'Investigation note' : 'Reason'}<textarea required minLength={5} maxLength={2000} rows={4} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} /></label>
        <ErrorMessage message={error} /><div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => actionDialog.current.close()}>Cancel</button><button className="button" disabled={busy || reason.trim().length < 5}>{busy ? 'Saving…' : 'Confirm change'}</button></div>
      </form>
    </dialog>
  </section>;
}
const REPORT_ACTIONS = [['investigating', 'Investigate'], ['resolved', 'Resolve'], ['dismissed', 'Dismiss'], ['open', 'Reopen']];
function Details({ section, data, token }) {
  if (section === 'users') return <><h3>{data.first_name} {data.last_name}</h3><p>#{data.user_id} · {data.email}</p><p>{human(data.role)} · {human(data.account_status)}</p><p>Registered {date(data.created_at)} · Latest login {date(data.last_login_at)}</p><div className="admin-metrics">{['listings', 'messages_sent', 'favorites', 'reports_submitted'].map(key => <div className="card" key={key}><strong>{data[key]}</strong><span>{human(key)}</span></div>)}</div><a className="button secondary" href={`/admin?tab=activity&userId=${data.user_id}`}>View user activity</a></>;
  return <><h3>{data.title}</h3><p>Listing #{data.property_id} · {human(data.listing_status)}</p><p>Owner: {data.owner_name} (#{data.owner_id}) · {data.owner_email}</p><p>{[data.address_line1, data.address_line2, data.city, data.state, data.zip_code].filter(Boolean).join(', ')}</p><p className="admin-text">{data.description || 'No description'}</p><dl className="admin-facts">{['property_type', 'monthly_rent', 'security_deposit', 'total_rooms', 'available_rooms', 'bathrooms', 'furnished', 'amenities', 'available_from', 'lease_term_months', 'contact_phone', 'contact_email', 'created_at', 'updated_at'].map(key => <div key={key}><dt>{human(key)}</dt><dd>{typeof data[key] === 'object' && data[key] !== null ? JSON.stringify(data[key]) : String(data[key] ?? '—')}</dd></div>)}</dl>
    <div className="admin-media">{data.media.map(item => <Media key={item.media_id} item={item} propertyId={data.property_id} token={token} />)}</div></>;
}
function Media({ item, propertyId, token }) {
  const [source, setSource] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    let active = true, url;
    adminApi.media(propertyId, item.media_id, token).then(value => { url = value; if (active) setSource(value); else URL.revokeObjectURL(value); }).catch(() => { if (active) setError('Media is unavailable on this server.'); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [propertyId, item.media_id, token]);
  return <figure>{source ? item.media_type === 'video' ? <video src={source} controls aria-label={item.file_name} /> : <img src={source} alt={item.file_name} /> : <p>{error || 'Loading media…'}</p>}<figcaption>{item.file_name}</figcaption></figure>;
}
