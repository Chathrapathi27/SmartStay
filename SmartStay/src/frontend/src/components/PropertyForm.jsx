import { useLoad } from '../hooks/useLoad';
import { useCallback } from 'react';
import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { AMENITIES, PROPERTY_TYPES, EMPTY_PROPERTY, validateProperty } from '../utils/validation';
import MediaUploader from './MediaUploader';
import { ErrorMessage, Loading } from './Feedback';
import { useAuth } from '../context/useAuth';
import { properties } from '../services/api';
export default function PropertyForm({ initialValue, onSave, saving, error }) {
  const [form, setForm] = useState(initialValue);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  function field(key, label, extra = {}) {
    return (
      <div className="field">
        <label htmlFor={key}>{label}</label>
        <input
          id={key}
          name={key}
          value={form[key] ?? ''}
          onChange={change}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? key + '-error' : undefined}
          {...extra}
        />
        {errors[key] && (
          <span className="field-error" id={key + '-error'}>
            {errors[key]}
          </span>
        )}
      </div>
    );
  }
  function submit(e) {
    e.preventDefault();
    const problems = validateProperty(form);
    setErrors(problems);
    if (Object.keys(problems).length) {
      requestAnimationFrame(() => e.target.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    onSave({
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      rent: Number(form.rent),
      bathrooms: form.bathrooms == null || form.bathrooms === '' ? null : Number(form.bathrooms),
      area: form.area == null || form.area === '' ? null : Number(form.area),
      rooms: Number(form.rooms),
      availableRooms: Number(form.availableRooms),
    });
  }
  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={saving} className="form-card">
        <legend className="sr-only">Property listing</legend>
        <div className="form-section">
          <span className="step">01</span>
          <div className="form-section-body">
            <h2>Property details</h2>
            <p>Enter the basic listing details.</p>
            {field('title', 'Listing title', {
              maxLength: 100,
              placeholder: 'e.g. Bright two-bedroom near campus',
              required: true,
            })}
            <label>
              Description
              <textarea
                name="description"
                value={form.description}
                onChange={change}
                rows="5"
                maxLength="3000"
                aria-invalid={!!errors.description}
                aria-describedby={errors.description ? 'description-error' : undefined}
                placeholder="What makes this space special?"
              />
              {errors.description && (
                <span className="field-error" id="description-error">
                  {errors.description}
                </span>
              )}
            </label>
            <label>
              Property Type
              <select
                value={form.propertyType || 'Apartment'}
                onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {field('location', 'Location', { placeholder: 'e.g. Denton, TX', required: true })}
          </div>
        </div>
        <div className="form-section">
          <span className="step">02</span>
          <div className="form-section-body">
            <h2>Price & availability</h2>
            <p>Enter the monthly rent and room counts.</p>
            <div className="form-grid">
              {field('rent', 'Monthly rent ($)', {
                type: 'number',
                min: '0.01',
                step: '0.01',
                required: true,
              })}
              {field('rooms', 'Total rooms', {
                type: 'number',
                min: '1',
                step: '1',
                required: true,
              })}
              {field('bathrooms', 'Bathrooms (optional)', {
                type: 'number',
                min: '0',
                step: '0.5',
              })}
              {field('area', 'Area in sq ft (optional)', { type: 'number', min: '0', step: '1' })}
              {field('availableRooms', 'Available rooms', {
                type: 'number',
                min: '0',
                step: '1',
                required: true,
              })}
              <label>
                Listing availability
                <select name="availability" value={form.availability} onChange={change}>
                  <option value="AVAILABLE">Available</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </select>
              </label>
            </div>
            <small>
              An available listing must have at least one open room. Unavailable listings cannot be
              presented as available.
            </small>
          </div>
        </div>
        <div className="form-section">
          <span className="step">03</span>
          <div className="form-section-body">
            <h2>Amenities</h2>
            <p>Select the amenities included in your space.</p>
            <div className="amenity-options">
              {AMENITIES.map((a) => (
                <label key={a}>
                  <input
                    type="checkbox"
                    checked={form.amenities.includes(a)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        amenities: e.target.checked
                          ? [...form.amenities, a]
                          : form.amenities.filter((x) => x !== a),
                      })
                    }
                  />
                  {a}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="form-section">
          <span className="step">04</span>
          <div className="form-section-body">
            <h2>Photos and video</h2>
            <p>Add photos and video so people can take a closer look.</p>
            <MediaUploader
              media={form.media}
              onChange={(media) => setForm((f) => ({ ...f, media }))}
              onBusy={setUploading}
              disabled={saving}
            />
          </div>
        </div>
        <ErrorMessage message={error} />
        {Object.keys(errors).length > 0 && (
          <ErrorMessage message="Please correct the highlighted fields before saving." />
        )}
        <div className="form-actions">
          <Link className="button secondary" to="/owner">
            Cancel
          </Link>
          <button className="button" disabled={saving || uploading}>
            {saving ? 'Saving listing…' : initialValue.id ? 'Save changes' : 'Publish Post'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

// The same page handles new posts and edits.
export function PropertyEditor() {
  const { id } = useParams();
  const auth = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const loaded = useLoad(useCallback(() => (id ? properties.get(id) : Promise.resolve(EMPTY_PROPERTY)), [id]));
  async function save(data) {
    setSaving(true);
    setError('');
    try {
      const payload = Object.fromEntries(Object.entries(data).filter(([key]) => !['id', 'ownerId', 'createdAt'].includes(key)));
      const result = id
        ? await properties.update(id, payload, auth)
        : await properties.create(payload, auth);
      navigate('/properties/' + result.id, { state: { saved: true }, replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="page narrow">
      <Link className="back-link" to="/owner">
        ← My listings
      </Link>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PROPERTY MANAGEMENT</span>
          <h1>{id ? 'Edit Property Post' : 'Create a Property Post'}</h1>
          <p>Share the details, availability, photos, and video of your property.</p>
        </div>
      </div>
      {loaded.loading ? (
        <Loading />
      ) : loaded.error ? (
        <ErrorMessage message={loaded.error} />
      ) : id && String(loaded.data.ownerId) !== String(auth.user.id) ? (
        <ErrorMessage message="You can only edit your own listings." />
      ) : (
        <PropertyForm
          key={id || 'new'}
          initialValue={loaded.data}
          onSave={save}
          saving={saving}
          error={error}
        />
      )}
    </div>
  );
}
