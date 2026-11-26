import { useState } from 'react';

export default function PasswordField({
  id,
  name = 'password',
  label = 'Password',
  value,
  onChange,
  error,
  hint,
  autoComplete,
  required = false,
}) {
  const [visible, setVisible] = useState(false);
  const fieldId = id || `field-${name}`;
  const helpId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="form-field password-field">
      <label htmlFor={fieldId}>{label}</label>
      <div className="password-control">
        <input
          id={fieldId}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={helpId}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && <p id={`${fieldId}-error`} className="field-error">{error}</p>}
      {!error && hint && <p id={`${fieldId}-hint`} className="field-hint">{hint}</p>}
    </div>
  );
}
