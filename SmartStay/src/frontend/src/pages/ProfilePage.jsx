import { useLoad } from '../hooks/useLoad';
import { useCallback } from 'react';
import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { profiles } from '../services/api';
import { ErrorMessage, Loading } from '../components/Feedback';
function ProfileForm({ initial, auth }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    if (!form.name.trim()) {
      setError('Your name is required.');
      return;
    }
    setBusy(true);
    try {
      await profiles.update(
        {
          name: form.name.trim(),
          phone: form.phone,
          budget: form.budget === '' ? null : Number(form.budget),
          preferredLocation: form.preferredLocation,
          bio: form.bio,
        },
        auth,
      );
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-card profile-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend className="sr-only">Profile information</legend>
        {[
          ['name', 'Full name'],
          ['phone', 'Phone Number'],
          ['budget', 'Monthly budget ($)'],
          ['preferredLocation', 'Preferred location'],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              name={key}
              type={key === 'budget' ? 'number' : key === 'phone' ? 'tel' : 'text'}
              min={key === 'budget' ? '0' : undefined}
              required={key === 'name'}
              value={form[key] ?? ''}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
          About you
          <textarea
            rows="4"
            maxLength="2000"
            value={form.bio || ''}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </label>
        <ErrorMessage message={error} />
        {saved && (
          <div className="notice success" role="status">
            Your profile has been saved.
          </div>
        )}
        <button className="button">{busy ? 'Saving…' : 'Save profile'}</button>
      </fieldset>
    </form>
  );
}
export default function ProfilePage() {
  const auth = useAuth();
  const loaded = useLoad(useCallback(() => profiles.get({ user: auth.user, token: auth.token }), [auth.user, auth.token]));
  return (
    <div className="page narrow">
      <div className="page-heading">
        <div>
          <span className="eyebrow">MY PROFILE</span>
          <h1>My Profile</h1>
          <p>Keep your details and housing preferences up to date.</p>
        </div>
      </div>
      {loaded.loading ? (
        <Loading />
      ) : loaded.error ? (
        <ErrorMessage message={loaded.error} />
      ) : (
        <ProfileForm initial={loaded.data} auth={auth} />
      )}
    </div>
  );
}
