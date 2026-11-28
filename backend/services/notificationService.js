// Extensible notification dispatcher — safely records events when SMTP/email credentials are absent
export const dispatchNotification = async ({ type, recipient, subject, payload = {} }) => {
  const configured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  const record = {
    type,
    recipient,
    subject,
    delivered: false,
    provider: configured ? 'smtp' : 'log-only',
    timestamp: new Date().toISOString(),
  };

  if (process.env.NODE_ENV !== 'test') {
    console.log('[Notification]', JSON.stringify({ ...record, payload }));
  }
  return record;
};
