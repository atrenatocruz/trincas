export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}) {
  return (
    <div
      className="fixed inset-0 z-50 overscroll-contain flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-card bg-paper p-6 shadow-stack">
        <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
        <p className="mt-2 font-body text-sm text-ink-soft">{message}</p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-ink/20 px-4 py-3 font-display font-semibold text-ink"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-full bg-garnet px-4 py-3 font-display font-semibold text-paper"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
