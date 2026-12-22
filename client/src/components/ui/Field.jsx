export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      {label ? <span className="field__label">{label}</span> : null}
      {children}
      {error ? (
        <span className="field__error">{error}</span>
      ) : hint ? (
        <span className="field__hint">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput({ className = '', ...props }) {
  return <input className={`field__input ${className}`.trim()} {...props} />;
}

export function Textarea({ className = '', ...props }) {
  return <textarea className={`field__input field__input--area ${className}`.trim()} rows={3} {...props} />;
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`field__input field__input--select ${className}`.trim()} {...props}>
      {children}
    </select>
  );
}
