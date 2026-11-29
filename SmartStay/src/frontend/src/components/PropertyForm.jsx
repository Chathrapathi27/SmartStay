import { useLoad } from "../hooks/useLoad";
import { useCallback } from "react";
import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  AMENITIES,
  PROPERTY_TYPES,
  EMPTY_PROPERTY,
  validateProperty,
} from "../utils/validation";
import MediaUploader from "./MediaUploader";
import { ErrorMessage, Loading } from "./Feedback";
import { useAuth } from "../context/useAuth";
import { properties } from "../services/api";

function normalizePropertyForForm(property) {
  if (!property) return EMPTY_PROPERTY;

  const propertyTypes = {
    apartment: "Apartment",
    house: "House",
    condo: "Condo",
    townhouse: "Townhouse",
    studio: "Studio",
    shared_room: "Shared Room",
  };

  return {
    ...EMPTY_PROPERTY,
    ...property,
    title: property.title ?? "",
    description: property.description ?? "",
    addressLine1: property.addressLine1 ?? "",
    addressLine2: property.addressLine2 ?? "",
    city: property.city ?? "",
    state: property.state ?? "",
    zipCode: property.zipCode ?? "",
    propertyType:
      propertyTypes[property.propertyType] ??
      property.propertyType ??
      "Apartment",
    availability: (
      property.listingStatus ??
      property.availability ??
      "AVAILABLE"
    ).toUpperCase(),
    rent: property.rent == null ? "" : String(property.rent),
    securityDeposit:
      property.securityDeposit == null ? "" : String(property.securityDeposit),
    rooms: property.rooms == null ? "" : String(property.rooms),
    availableRooms:
      property.availableRooms == null ? "" : String(property.availableRooms),
    bathrooms: property.bathrooms == null ? "" : String(property.bathrooms),
    furnished: Boolean(property.furnished),
    amenities: Array.isArray(property.amenities)
      ? property.amenities
      : typeof property.amenities === "string"
        ? (() => {
            try {
              return JSON.parse(property.amenities);
            } catch {
              return [];
            }
          })()
        : [],
    availableFrom: property.availableFrom
      ? String(property.availableFrom).slice(0, 10)
      : "",
    leaseTermMonths:
      property.leaseTermMonths == null ? "" : String(property.leaseTermMonths),
  };
}

export default function PropertyForm({ initialValue, onSave, saving, error, auth }) {
  const [form, setForm] = useState(() =>
    normalizePropertyForForm(initialValue),
  );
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
          value={form[key] ?? ""}
          onChange={change}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? key + "-error" : undefined}
          {...extra}
        />
        {errors[key] && (
          <span className="field-error" id={key + "-error"}>
            {errors[key]}
          </span>
        )}
      </div>
    );
  }
  function submit(e) {
    e.preventDefault();
    const problems = validateProperty(form);
    console.log("Property form values:", form);
    console.log("Property validation errors:", problems);
    setErrors(problems);
    if (Object.keys(problems).length) {
      requestAnimationFrame(() =>
        e.target.querySelector('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    onSave({
      ...form,
      title: String(form.title ?? "").trim(),
      description: String(form.description ?? "").trim(),
      rent: Number(form.rent),
      securityDeposit:
        form.securityDeposit === "" || form.securityDeposit == null
          ? null
          : Number(form.securityDeposit),
      rooms: Number(form.rooms),
      availableRooms: Number(form.availableRooms),
      bathrooms:
        form.bathrooms === "" || form.bathrooms == null
          ? null
          : Number(form.bathrooms),
      furnished: Boolean(form.furnished),
      availableFrom: form.availableFrom || null,
      leaseTermMonths:
        form.leaseTermMonths === "" || form.leaseTermMonths == null
          ? null
          : Number(form.leaseTermMonths),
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
            {field("title", "Listing title", {
              maxLength: 100,
              placeholder: "e.g. Bright two-bedroom near campus",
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
                aria-describedby={
                  errors.description ? "description-error" : undefined
                }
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
                value={form.propertyType || "Apartment"}
                onChange={(e) =>
                  setForm({ ...form, propertyType: e.target.value })
                }
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {field("addressLine1", "Street address", {
              maxLength: 200,
              placeholder: "123 Main Street",
              required: true,
            })}

            {field("addressLine2", "Apartment, unit (optional)", {
              maxLength: 200,
              placeholder: "Unit 4B",
            })}

            <div className="form-grid">
              {field("city", "City", { maxLength: 100, required: true })}
              {field("state", "State", {
                maxLength: 2,
                placeholder: "TX",
                required: true,
              })}
              {field("zipCode", "ZIP code", {
                maxLength: 10,
                placeholder: "76201",
                required: true,
              })}
            </div>
          </div>
        </div>
        <div className="form-section">
          <span className="step">02</span>
          <div className="form-section-body">
            <h2>Price & availability</h2>
            <p>Enter the monthly rent and room counts.</p>
            <div className="form-grid">
              {field("rent", "Monthly rent ($)", {
                type: "number",
                min: "0.01",
                step: "0.01",
                required: true,
              })}
              {field("securityDeposit", "Security deposit ($)", {
                type: "number",
                min: 0,
                step: "0.01",
                placeholder: "e.g. 1000",
              })}
              {field("rooms", "Total rooms", {
                type: "number",
                min: "1",
                step: "1",
                required: true,
              })}
              {field("bathrooms", "Bathrooms (optional)", {
                type: "number",
                min: "0",
                step: "0.5",
              })}
              {field("availableRooms", "Available rooms", {
                type: "number",
                min: "0",
                step: "1",
                required: true,
              })}
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  name="furnished"
                  checked={Boolean(form.furnished)}
                  onChange={(e) =>
                    setForm({ ...form, furnished: e.target.checked })
                  }
                />
                Furnished
              </label>
              <label>
                Listing availability
                <select
                  name="availability"
                  value={form.availability}
                  onChange={change}
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </label>
              {field("availableFrom", "Available from", {
                type: "date",
              })}

              {field("leaseTermMonths", "Lease term (months)", {
                type: "number",
                min: 1,
                max: 255,
                step: 1,
                placeholder: "e.g. 12",
              })}
            </div>
            <small>
              An available listing must have at least one open room. Unavailable
              listings cannot be presented as available.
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
              propertyId={initialValue?.id}
              auth={auth}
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
            {saving
              ? "Saving listing…"
              : initialValue.id
                ? "Save changes"
                : "Publish Post"}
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
  const [error, setError] = useState("");

  const loaded = useLoad(
    useCallback(async () => {
      if (!id) {
        return { ...EMPTY_PROPERTY, media: [] };
      }

      const property = await properties.get(id);
      const media = await properties.media(id, auth);

      return {
        ...EMPTY_PROPERTY,
        ...property,
        media: Array.isArray(media) ? media : [],
      };
    }, [id, auth]),
  );

  async function save(data) {
    setSaving(true);
    setError("");

    try {
      const { media = [], ...propertyData } = data;

      const payload = Object.fromEntries(
        Object.entries(propertyData).filter(
          ([key]) => !["id", "ownerId", "createdAt", "updatedAt"].includes(key),
        ),
      );

      const result = id
        ? await properties.update(id, payload, auth)
        : await properties.create(payload, auth);

      const pendingFiles = media
        .filter((item) => item.pending && item.file)
        .map((item) => item.file);

      if (pendingFiles.length > 0) {
        await properties.upload(result.id, pendingFiles, auth);
      }

      navigate("/properties/" + result.id, {
        state: { saved: true },
        replace: true,
      });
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
          <h1>{id ? "Edit Property Post" : "Create a Property Post"}</h1>
          <p>
            Share the details, availability, photos, and video of your property.
          </p>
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
          key={id || "new"}
          initialValue={normalizePropertyForForm(loaded.data)}
          onSave={save}
          saving={saving}
          error={error}
          auth={auth}
        />
      )}
    </div>
  );
}
