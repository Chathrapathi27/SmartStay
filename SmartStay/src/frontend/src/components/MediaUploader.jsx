import { useState } from 'react';
import { validateMedia } from '../utils/validation';
import { properties } from '../services/api';
import { useAuth } from '../context/useAuth';
import { ErrorMessage } from './Feedback';
import Icon from './Icons';
export default function MediaUploader({ media, onChange, onBusy, disabled }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function uploadFiles(files) {
    if (busy || disabled) return;
    if (!files.length) return;
    const invalid = validateMedia(files, media.length);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    onBusy(true);
    try {
      const added = await properties.upload(files, auth);
      onChange([...media, ...added]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <>
      <label
        className={'upload-zone ' + (disabled ? 'disabled' : '')}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          uploadFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <Icon name="upload" size={28} />
        <strong>{busy ? 'Preparing your media…' : 'Drag photos/video here or choose files'}</strong>
        <span>JPG, PNG, WebP up to 5 MB · MP4, WebM up to 25 MB</span>
        <span>Up to 8 files. The first photo becomes your cover.</span>
        <input
          aria-label="Upload photos or videos"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          onChange={(e) => {
            const files = Array.from(e.target.files);
            e.target.value = '';
            uploadFiles(files);
          }}
          disabled={busy || disabled}
        />
      </label>
      <ErrorMessage message={error} />
      <div className="media-previews">
        {media.map((m, index) => (
          <div className="media-preview" key={m.id}>
            {m.type.startsWith('video/') ? (
              <video src={m.url} controls preload="metadata" aria-label={m.name} />
            ) : (
              <img src={m.url} alt={m.name} />
            )}
            <div>
              <span>{m.name}</span>
              <button
                className="text-button"
                type="button"
                disabled={busy || disabled}
                aria-label={'Remove ' + m.name}
                onClick={() => onChange(media.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
