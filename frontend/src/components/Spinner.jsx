// Shown while a page waits for the API.
export default function Spinner({ label = 'Loading...' }) {
  return (
    <p className="spinner" role="status">
      {label}
    </p>
  );
}
