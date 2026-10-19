// Ignore an old request after the user changes pages or filters.
export function ErrorMessage({ message }) {
  return message ? (
    <div className="notice error" role="alert">
      {message}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="spinner" /> Loading…
    </div>
  );
}
export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <span className="empty-symbol">⌂</span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
