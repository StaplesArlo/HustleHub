// A coloured message box. type can be "error" (default), "success" or "info".
// Nothing is rendered when there is no message, so pages can always include it.
export default function Alert({ type = 'error', children }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
