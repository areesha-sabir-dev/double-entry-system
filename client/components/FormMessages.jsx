// Messages shown on a form itself instead of as pop-ups.

// The problem with one field, shown right under it. Give the field
// aria-describedby={id} so screen readers read it with the field.
export function FieldError({ id, children }) {
  if (!children) return null
  return (
    <p id={id} className="-mt-3 text-sm text-mauve-700 flex items-start gap-1.5">
      <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>{children}</span>
    </p>
  )
}

// A message about the whole form: an error from the server, or good news.
export function FormAlert({ type = "error", children }) {
  if (!children) return null
  const look = type === "success"
    ? "border-sage-300 bg-sage-50 text-sage-800"
    : "border-mauve-300 bg-mauve-50 text-mauve-800"
  return (
    <p role={type === "success" ? "status" : "alert"} className={`rounded-lg border px-4 py-3 text-sm ${look}`}>
      {children}
    </p>
  )
}
