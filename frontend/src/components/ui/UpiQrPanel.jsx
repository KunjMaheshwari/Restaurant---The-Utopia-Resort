import React, { useState } from 'react';
import { Download, QrCode, ShieldAlert } from 'lucide-react';
import { PROTOTYPE_CONFIG } from '../../config/prototypeConfig';
import './UpiQrPanel.css';

const QR_ASSET_PATH = '/assets/upi/utopia-upi-qr.png';

const UpiQrPanel = ({ amount, currency = '₹', utr, onUtrChange, utrError }) => {
  const [qrLoadError, setQrLoadError] = useState(false);
  const isPrototype = PROTOTYPE_CONFIG.isPrototype;
  const showRealQr = !isPrototype && !qrLoadError;

  return (
    <div className="upi-qr-panel" aria-label="Direct UPI QR Payment">
      <div className="upi-qr-panel__header">
        <div>
          <span className="upi-qr-panel__eyebrow">
            {isPrototype ? 'Prototype Demo · Direct UPI QR' : 'Direct UPI QR Payment'}
          </span>
          <h3>
            Payable Amount: <strong>{currency}{Number(amount || 0).toFixed(2)}</strong>
          </h3>
        </div>
        <span className="upi-qr-panel__apps">GPay · PhonePe · Paytm · BHIM</span>
      </div>

      {isPrototype && (
        <div className="upi-qr-panel__demo-alert" role="note">
          <ShieldAlert size={16} aria-hidden="true" />
          <span>
            <strong>Prototype Mode Active:</strong> Do not transfer real money. Official resort UPI
            QR collection is disabled until management approval. Use a synthetic 12-digit UTR (e.g.{' '}
            <code>412345678901</code>) to test submission and admin verification.
          </span>
        </div>
      )}

      <div className="upi-qr-panel__qr-stage">
        {showRealQr ? (
          <div className="upi-qr-panel__qr-frame">
            <img
              src={QR_ASSET_PATH}
              alt="Official UPI QR Code for THE UTOPIA RESORT"
              className="upi-qr-panel__qr-img"
              onError={() => setQrLoadError(true)}
            />
          </div>
        ) : (
          <div className="upi-qr-panel__placeholder" role="img" aria-label="Prototype Demo UPI QR Placeholder">
            <QrCode size={72} strokeWidth={1.4} aria-hidden="true" />
            <strong>DEMO UPI QR PLACEHOLDER</strong>
            <span>
              {isPrototype
                ? 'Official Utopia Resort UPI QR will appear here after management approval.'
                : 'Official QR asset (/assets/upi/utopia-upi-qr.png) is pending upload.'}
            </span>
          </div>
        )}

        {showRealQr && (
          <a
            href={QR_ASSET_PATH}
            download="the-utopia-resort-upi-qr.png"
            className="upi-qr-panel__download"
          >
            <Download size={14} /> Download UPI QR
          </a>
        )}
      </div>

      <ol className="upi-qr-panel__steps">
        <li>Open Google Pay, PhonePe, Paytm, BHIM, or any UPI app and scan the QR code above.</li>
        <li>
          Pay the exact order total of{' '}
          <strong>{currency}{Number(amount || 0).toFixed(2)}</strong>.
        </li>
        <li>Enter your 12–22 character UPI Transaction Reference Number (UTR) below to submit.</li>
      </ol>

      <div className="upi-qr-panel__utr-field">
        <label htmlFor="co-upi-utr">UPI Transaction Reference Number (UTR) *</label>
        <input
          id="co-upi-utr"
          name="utr"
          type="text"
          value={utr}
          onChange={(e) => onUtrChange(e.target.value)}
          placeholder={isPrototype ? 'Demo UTR e.g. 412345678901' : 'Enter 12-digit UTR from your UPI app'}
          maxLength={22}
          autoComplete="off"
          required
        />
        {utrError && <span className="field-error">{utrError}</span>}
      </div>

      <p className="upi-qr-panel__notice">
        After completing your payment, enter your UPI transaction reference number to submit your
        order. Your payment will be verified by the resort.
      </p>
    </div>
  );
};

export default UpiQrPanel;
