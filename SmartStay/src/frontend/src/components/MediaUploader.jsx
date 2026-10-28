import { useEffect, useRef, useState } from "react";
import { properties } from "../services/api";
import { validateMedia } from "../utils/validation";
import { ErrorMessage } from "./Feedback";
import Icon from "./Icons";


function SavedMediaPreview({ item, propertyId, auth }) {
  const [fileUrl, setFileUrl] = useState("");

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    properties
      .getMediaFile(propertyId, item.id, auth)
      .then((url) => {
        objectUrl = url;
        if (active) {
          setFileUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch((error) => {
        console.error("Could not load property media:", error);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [propertyId, item.id, auth]);

  if (!fileUrl) {
    return <span>Loading media preview…</span>;
  }

  if (item.type?.startsWith("video/") || item.mediaType === "video") {
    return (
      <video src={fileUrl} controls preload="metadata" aria-label={item.name} />
    );
  }

  return <img src={fileUrl} alt={item.name} />;
}


export default function MediaUploader({
  media = [],
  propertyId,
  auth,
  onChange,
  onBusy,
  disabled,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function selectFiles(files) {
    if (busy || disabled || !files.length) return;

    setError("");

    const invalid = validateMedia(files, media.length);

    if (invalid) {
      setError(invalid);
      return;
    }

    const added = files.map((file) => ({
      id: `pending-${crypto.randomUUID()}`,
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
      file,
      pending: true,
    }));

    onChange([...media, ...added]);
  }

  return (
    <>
      <label
        className={"upload-zone " + (disabled ? "disabled" : "")}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          selectFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <Icon name="upload" size={28} />

        <strong>
          {busy
            ? "Preparing your media…"
            : "Drag photos/video here or choose files"}
        </strong>

        <span>JPG, PNG, WebP up to 5 MB · MP4, WebM up to 25 MB</span>

        <span>Up to 8 files. The first photo becomes your cover.</span>

        <input
          aria-label="Upload photos or videos"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          onChange={(e) => {
            selectFiles(Array.from(e.target.files));
            e.target.value = "";
          }}
          disabled={busy || disabled}
        />
      </label>

      <ErrorMessage message={error} />

      <div className="media-previews">
        {media.map((m, index) => (
          <div className="media-preview" key={m.id}>
            {m.pending ? (
              m.type.startsWith("video/") ? (
                <video
                  src={m.url}
                  controls
                  preload="metadata"
                  aria-label={m.name}
                />
              ) : (
                <img src={m.url} alt={m.name} />
              )
            ) : (
              <SavedMediaPreview item={m} propertyId={propertyId} auth={auth} />
            )}

            <div>
              <span>
                {m.name}
                {m.pending ? " (pending upload)" : ""}
              </span>

              <button
                className="text-button"
                type="button"
                disabled={busy || disabled}
                aria-label={"Remove " + m.name}
                onClick={() => {
                  if (m.pending && m.url) {
                    URL.revokeObjectURL(m.url);
                  }

                  onChange(media.filter((_, i) => i !== index));
                }}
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
