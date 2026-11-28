import nodemailer from 'nodemailer';

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

const renderHeritageEmail = ({ heading, bodyHtml }) => `
  <div style="font-family: 'Manrope', Arial, sans-serif; background:#F5F0E6; padding:32px 16px; color:#211C19;">
    <div style="max-width:580px; margin:0 auto; background:#FBF8F2; border:1px solid #C6A77B; border-radius:8px; overflow:hidden;">
      <div style="background:#211C19; padding:22px 28px; border-bottom:2px solid #D6B77A;">
        <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#D6B77A;">Bhopal Vidisha Highway · Sanchi · MP</div>
        <div style="font-family: Georgia, serif; font-size:24px; color:#F5F0E6; margin-top:4px;">THE UTOPIA RESORT</div>
      </div>
      <div style="padding:28px;">
        <h2 style="font-family: Georgia, serif; color:#49362B; margin:0 0 14px;">${heading}</h2>
        <div style="font-size:14px; line-height:1.7; color:#49362B;">${bodyHtml}</div>
        <hr style="border:none; border-top:1px solid rgba(198,167,123,0.4); margin:24px 0 16px;" />
        <p style="font-size:12px; color:#705D51; margin:0;">
          The Utopia Resort, Bhopal Vidisha Highway, Sanchi, District Raisen, MP – 464661<br/>
          Phone: +91-8982249102 · Email: utopiasanchi@gmail.com
        </p>
      </div>
    </div>
  </div>
`;

export const dispatchNotification = async ({ type, recipient, subject, html, payload = {} }) => {
  const configured = isSmtpConfigured();
  const baseRecord = {
    type,
    recipient,
    subject,
    delivered: false,
    provider: configured ? 'smtp' : 'mock-log',
    timestamp: new Date().toISOString(),
  };

  if (!configured || process.env.NODE_ENV === 'test') {
    if (process.env.NODE_ENV !== 'test') {
      console.log('[Notification:mock-log]', JSON.stringify({ ...baseRecord, payload }));
    }
    return baseRecord;
  }

  try {
    const transporter = createTransporter();
    const from = process.env.SMTP_FROM || `THE UTOPIA RESORT <${process.env.SMTP_USER}>`;
    const renderedHtml =
      html ||
      renderHeritageEmail({
        heading: subject,
        bodyHtml: `<p>Thank you for connecting with <strong>THE UTOPIA RESORT</strong>. Your request (${type}) has been received by our hospitality desk.</p>`,
      });

    await transporter.sendMail({ from, to: recipient, subject, html: renderedHtml });

    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (adminEmail && adminEmail.toLowerCase() !== String(recipient).toLowerCase()) {
      await transporter
        .sendMail({
          from,
          to: adminEmail,
          subject: `[Admin Alert] ${subject}`,
          html: renderHeritageEmail({
            heading: `New ${type} notification`,
            bodyHtml: `<p>Recipient: ${recipient}</p><pre style="font-size:12px;">${JSON.stringify(payload, null, 2)}</pre>`,
          }),
        })
        .catch(() => {});
    }

    return { ...baseRecord, delivered: true };
  } catch (err) {
    console.error('[Notification:smtp-error]', err.message);
    return { ...baseRecord, delivered: false, error: err.message };
  }
};
