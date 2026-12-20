import { useEffect, useId, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useAppStore, type DialogState } from '../store/useAppStore';
import { Modal } from './Modal';

type ConfirmDialogState = Extract<DialogState, { kind: 'confirm' }>;
type PromptDialogState = Extract<DialogState, { kind: 'prompt' }>;

/** Renders whichever confirm / prompt dialog is currently requested by the store. */
export function DialogHost() {
  const dialog = useAppStore((state) => state.dialog);
  const resolveDialog = useAppStore((state) => state.resolveDialog);

  if (!dialog) return null;
  if (dialog.kind === 'confirm') {
    return <ConfirmDialog key={dialog.token} dialog={dialog} resolveDialog={resolveDialog} />;
  }
  return <PromptDialog key={dialog.token} dialog={dialog} resolveDialog={resolveDialog} />;
}

function ConfirmDialog({
  dialog,
  resolveDialog,
}: {
  dialog: ConfirmDialogState;
  resolveDialog: (value: boolean) => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Modal
      open
      onClose={() => resolveDialog(false)}
      title={dialog.title}
      description={dialog.message}
      size="sm"
      role="alertdialog"
      initialFocusRef={cancelRef}
      icon={
        dialog.danger ? (
          <span className="dialog-badge is-danger" aria-hidden="true">
            <TriangleAlert size={18} />
          </span>
        ) : undefined
      }
      footer={
        <>
          <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => resolveDialog(false)}>
            {dialog.cancelLabel}
          </button>
          <button
            type="button"
            className={dialog.danger ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={() => resolveDialog(true)}
          >
            {dialog.confirmLabel}
          </button>
        </>
      }
    />
  );
}

function PromptDialog({
  dialog,
  resolveDialog,
}: {
  dialog: PromptDialogState;
  resolveDialog: (value: string | null) => void;
}) {
  const [value, setValue] = useState(dialog.initialValue ?? '');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input) return;
      input.focus({ preventScroll: true });
      input.select();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const submit = () => {
    const problem = dialog.validate ? dialog.validate(value) : null;
    if (problem) {
      setError(problem);
      inputRef.current?.focus();
      return;
    }
    resolveDialog(value);
  };

  const canSubmit = value.trim().length > 0;

  return (
    <Modal
      open
      onClose={() => resolveDialog(null)}
      title={dialog.title}
      description={dialog.message}
      size="sm"
      initialFocusRef={inputRef}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => resolveDialog(null)}>
            {dialog.cancelLabel}
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={!canSubmit}>
            {dialog.confirmLabel}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="field"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className="field-label" htmlFor="dialog-prompt-input">
          {dialog.label}
        </label>
        <input
          ref={inputRef}
          id="dialog-prompt-input"
          type="text"
          className={`input${error ? ' has-error' : ''}`}
          value={value}
          maxLength={dialog.maxLength}
          placeholder={dialog.placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'dialog-prompt-error' : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
        />
        {error && (
          <p id="dialog-prompt-error" className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
