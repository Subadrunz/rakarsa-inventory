import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDeleteDialogProps {
  open: boolean;
  entityLabel: string;
  targetName: string;
  targetCode?: string;
  impactMessage: string;
  errorMessage?: string | null;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteDialog({
  open,
  entityLabel,
  targetName,
  targetCode,
  impactMessage,
  errorMessage,
  submitting = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  return (
    <Modal
      open={open}
      title={`Hapus ${entityLabel}`}
      onClose={onCancel}
      closeDisabled={submitting}
      maxWidth={460}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="alert alert-warning" role="note">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <div>
              Anda akan menghapus {entityLabel}{' '}
              <strong>{targetName}</strong>
              {targetCode ? (
                <>
                  {' '}
                  (<span className="mono">{targetCode}</span>)
                </>
              ) : null}
              .
            </div>
            <div style={{ marginTop: 4, fontSize: 13 }}>{impactMessage}</div>
          </div>
        </div>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={submitting}
          >
            {submitting ? 'Menghapus…' : 'Hapus'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
