import nodemailer from 'nodemailer';

let customTransporter = null;

/**
 * Allows automated tests to inject an in-memory Nodemailer transporter.
 */
export function setMailTransporter(transporter) {
  customTransporter = transporter;
}

function getTransporter() {
  if (customTransporter) {
    return customTransporter;
  }

  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      'SMTP email settings (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured in backend/.env.'
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Sends a verification link to the student's @utg.edu.gm email address.
 */
export async function sendVerificationEmail({ to, name, verificationUrl }) {
  const from = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim();
  if (!from && !customTransporter) {
    throw new Error('EMAIL_FROM (or SMTP_USER) is required in backend/.env.');
  }

  const transporter = getTransporter();
  const sender = from || 'no-reply@utg.edu.gm';
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verificationUrl);

  await transporter.sendMail({
    from: `"UTG Lost & Found" <${sender}>`,
    to,
    subject: 'Verify your UTG Lost & Found account',
    text: [
      `Hello ${name},`,
      '',
      'Please verify your @utg.edu.gm email address to activate your UTG Lost & Found account:',
      verificationUrl,
      '',
      'This link expires in 24 hours. If you did not create this account, you can ignore this email.',
    ].join('\n'),
    html: `
      <p>Hello ${safeName},</p>
      <p>Please verify your <strong>@utg.edu.gm</strong> email address to activate your UTG Lost &amp; Found account:</p>
      <p><a href="${safeUrl}">Verify my UTG email</a></p>
      <p>Or copy and paste this link into your browser:<br />${safeUrl}</p>
      <p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>
    `,
  });
}
