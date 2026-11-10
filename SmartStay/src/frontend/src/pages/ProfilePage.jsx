import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLoad } from '../hooks/useLoad';
import { useAuth } from '../context/useAuth';
import { roommateApi } from '../services/roommateApi';
import { choices, ranges, textLimits, labelValue, toForm, toPayload } from '../services/roommateModel';
import { ErrorMessage, Loading } from '../components/Feedback';
import './Roommates.css';

function ProfileForm({ initial, auth }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const set = (key, value) => { setForm(current => ({ ...current, [key]: value })); setSaved(false); };
  const field = (key, label, type = 'text') => <label key={key}>{label}<input name={key} type={type} value={form[key]} onChange={e => set(key, e.target.value)} required={key === 'first_name' || key === 'last_name'} maxLength={textLimits[key]} min={ranges[key]?.[0]} max={ranges[key]?.[1]} step={type === 'number' ? (key.startsWith('budget_') ? '0.01' : '1') : undefined} /></label>;
  const select = (key, label, options, optional = true) => <label key={key}>{label}<select name={key} value={form[key]} onChange={e => set(key, e.target.value)}>{optional && <option value="">No preference / not specified</option>}{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
  const enumField = (key, label) => select(key, label, choices[key].map(value => [value, labelValue(value)]), key !== 'pref_roommate_gender');
  const yesNo = (key, label, optional = true) => select(key, label, [['true', 'Yes'], ['false', 'No']], optional);
  async function submit(event) {
    event.preventDefault(); setError(''); setSaved(false);
    let payload;
    try { payload = toPayload(form); } catch (err) { setError(err.message); return; }
    setBusy(true);
    try { const result = await roommateApi.save(payload, auth); setForm(toForm(result)); setSaved(true); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="form-card roommate-form" onSubmit={submit}>
    <fieldset disabled={busy}><legend>About you</legend>
      <p className="roommate-hint">Names are required. Other details are optional. Contact details and date of birth stay out of roommate search results.</p>
      <div className="roommate-fields">{field('first_name', 'First name')}{field('last_name', 'Last name')}{field('phone', 'Phone number', 'tel')}{field('date_of_birth', 'Date of birth', 'date')}{enumField('gender', 'Gender')}{enumField('occupation', 'Occupation')}{field('university', 'University')}</div>
      <label>About you<textarea name="bio" rows="4" maxLength="1000" value={form.bio} onChange={e => set('bio', e.target.value)} /></label>
    </fieldset>
    <fieldset disabled={busy}><legend>Housing plans</legend><div className="roommate-fields">{field('preferred_city', 'Preferred city')}{field('preferred_area', 'Preferred area')}{field('budget_min', 'Minimum monthly budget ($)', 'number')}{field('budget_max', 'Maximum monthly budget ($)', 'number')}{field('move_in_date', 'Move-in date', 'date')}{field('rooms_needed', 'Rooms needed', 'number')}</div></fieldset>
    <fieldset disabled={busy}><legend>Lifestyle</legend><div className="roommate-fields">{field('cleanliness_level', 'Cleanliness (1–5)', 'number')}{enumField('sleep_schedule', 'Sleep schedule')}{enumField('study_work_schedule', 'Study / work schedule')}{enumField('smoking', 'Smoking')}{enumField('drinking', 'Drinking')}{enumField('guests_frequency', 'Guests')}{yesNo('has_pets', 'Do you have pets?')}</div><label>Hobbies (separate with commas)<input name="hobbies" value={form.hobbies} onChange={e => set('hobbies', e.target.value)} /><small>Up to 20 hobbies, 40 characters each.</small></label></fieldset>
    <fieldset disabled={busy}><legend>Roommate preferences</legend>
      <div className="roommate-fields">{yesNo('looking_for_roommate', 'Show my profile to potential roommates', false)}{enumField('pref_roommate_gender', 'Preferred roommate gender')}{field('pref_age_min', 'Minimum roommate age', 'number')}{field('pref_age_max', 'Maximum roommate age', 'number')}{field('pref_min_cleanliness', 'Minimum cleanliness (1–5)', 'number')}{yesNo('pref_smoking_ok', 'Smoking acceptable?')}{yesNo('pref_pets_ok', 'Pets acceptable?')}</div>
      <p className="roommate-hint">Choosing Yes includes your name, city, bio and lifestyle in roommate search. Turning it off removes you from this directory. Preferences are saved for your planning; browsing currently filters by city, without a compatibility score.</p>
      <label>Additional preferences<textarea name="pref_notes" rows="3" maxLength="1000" value={form.pref_notes} onChange={e => set('pref_notes', e.target.value)} /></label>
    </fieldset>
    <ErrorMessage message={error} />{saved && <div className="notice success" role="status">Your profile and roommate preferences have been saved.</div>}
    <button className="button" disabled={busy}>{busy ? 'Saving…' : initial.profile_updated_at ? 'Update profile' : 'Save profile'}</button>
  </form>;
}
export default function ProfilePage() {
  const auth = useAuth();
  const loaded = useLoad(useCallback(() => roommateApi.get({ user: auth.user, token: auth.token }), [auth.user, auth.token]));
  return <div className="page narrow"><div className="page-heading"><div><span className="eyebrow">MY SMARTSTAY</span><h1>My roommate profile</h1><p>Share a little about yourself and the home you’re looking for.</p></div><Link className="button secondary" to="/roommates">Find roommates</Link></div>
    {loaded.loading ? <Loading /> : loaded.error ? <><ErrorMessage message={loaded.error} /><button className="button secondary" onClick={loaded.reload}>Try again</button></> : <ProfileForm initial={loaded.data} auth={auth} />}
  </div>;
}
