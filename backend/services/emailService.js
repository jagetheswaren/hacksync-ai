const { Resend } = require('resend');

/**
 * Send a transactional email via Resend when RESEND_API_KEY is configured.
 * Never fakes delivery if the key is absent.
 */
async function sendEmail({ to, subject, html }) {
  if (!process.env.RESEND_API_KEY) {
    return { sent: false, reason: 'RESEND_API_KEY is not configured.' };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: process.env.RESEND_FROM || 'HackSync AI <onboarding@resend.dev>',
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
  });
  if (error) throw new Error(error.message);
  return { sent: true, id: data?.id };
}

module.exports = { sendEmail };
