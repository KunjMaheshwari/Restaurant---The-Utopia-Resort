import React from 'react';
import HeritageButton from './HeritageButton';
import './ui.css';

const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div className="heritage-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="heritage-modal">
        <h3 id="confirm-title" className="heritage-modal__title">
          {title}
        </h3>
        <p className="heritage-modal__message">{message}</p>
        <div className="heritage-modal__actions">
          <HeritageButton variant="secondary" size="sm" onClick={onCancel}>
            {cancelLabel}
          </HeritageButton>
          <HeritageButton variant={variant} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </HeritageButton>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
