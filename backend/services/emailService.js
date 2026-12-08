const { Resend } = require('resend');
const mongoose = require('mongoose');
const EmailLog = require('../models/EmailLog');
const { getPrimaryClientUrl } = require('../utils/validation');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapBauhausTemplate({ heading, bodyHtml, ctaLabel, ctaUrl }) {
  const safeHeading = escapeHtml(heading);
  const safeCtaLabel = ctaLabel ? escapeHtml(ctaLabel) : '';
  const safeCtaUrl = ctaUrl ? escapeHtml(ctaUrl) : '';
  return `
    <div style="font-family:Inter,Arial,sans-serif;background:#F4F4F0;color:#403E3F;padding:32px;">
      <div style="max-width:560px;margin:0 auto;background:#FBFBF9;border:2px solid #403E3F;padding:28px;">
        <div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#C9261F;margin-bottom:8px;">HackSync AI</div>
        <h2 style="margin:0 0 16px;font-size:24px;line-height:1.2;color:#403E3F;">${safeHeading}</h2>
        <div style="font-size:15px;line-height:1.6;color:#403E3F;">${bodyHtml}</div>
        ${
          safeCtaLabel && safeCtaUrl
            ? `<div style="margin-top:24px;"><a href="${safeCtaUrl}" style="display:inline-block;background:#E0322D;color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 20px;border:2px solid #403E3F;">${safeCtaLabel}</a></div>`
            : ''
        }
      </div>
    </div>
  `;
}

async function recordEmailLog(entry) {
  try {
    if (mongoose.connection.readyState === 1) {
      await EmailLog.create(entry);
    }
  } catch {
    // Non-blocking audit log
  }
}

/**
 * Send a transactional email via Resend when RESEND_API_KEY is configured.
 * Retries once on transient errors and never fakes delivery if unconfigured or failed.
 */
async function sendEmail({ to, subject, html, userId = null, eventType = 'transactional' }) {
  const recipient = Array.isArray(to) ? to[0] : to;
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    await recordEmailLog({
      user: userId,
      to: String(recipient || ''),
      subject,
      eventType,
      status: 'skipped',
      error: 'RESEND_API_KEY is not configured.',
      attempts: 0,
    });
    return { sent: false, reason: 'RESEND_API_KEY is not configured.' };
  }

  const resend = new Resend(apiKey);
  const from = process.env.RESEND_FROM || 'HackSync AI <onboarding@resend.dev>';
  let lastError = null;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { data, error } = await resend.emails.send({
        from,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
      });
      if (error) {
        throw new Error(error.message || 'Resend API returned an error.');
      }
      await recordEmailLog({
        user: userId,
        to: String(recipient || ''),
        subject,
        eventType,
        status: 'sent',
        providerId: data?.id || '',
        attempts: attempt,
      });
      return { sent: true, id: data?.id || '' };
    } catch (err) {
      lastError = err;
    }
  }

  const errMsg = String(lastError?.message || 'Email delivery failed.').slice(0, 250);
  await recordEmailLog({
    user: userId,
    to: String(recipient || ''),
    subject,
    eventType,
    status: 'failed',
    error: errMsg,
    attempts: maxAttempts,
  });
  return { sent: false, reason: errMsg };
}

function canSendActivityEmail(user) {
  return Boolean(user?.email) && user?.notificationPreferences?.emailEnabled !== false;
}

async function sendVerificationEmail({ user, verifyUrl }) {
  if (!user?.email) return { sent: false, reason: 'No recipient email.' };
  return sendEmail({
    to: user.email,
    userId: user._id,
    eventType: 'email_verification',
    subject: 'Verify your HackSync AI email address',
    html: wrapBauhausTemplate({
      heading: 'Verify your email',
      bodyHtml: `<p>Hi ${escapeHtml(user.name)},</p><p>Confirm your email address to complete your HackSync AI account setup. This link expires in 24 hours.</p>`,
      ctaLabel: 'Verify Email →',
      ctaUrl: verifyUrl,
    }),
  });
}

async function sendPasswordResetEmail({ user, resetUrl }) {
  if (!user?.email) return { sent: false, reason: 'No recipient email.' };
  return sendEmail({
    to: user.email,
    userId: user._id,
    eventType: 'password_reset',
    subject: 'Reset your HackSync AI password',
    html: wrapBauhausTemplate({
      heading: 'Password reset requested',
      bodyHtml: `<p>Hi ${escapeHtml(user.name)},</p><p>Use the single-use link below to reset your password. It expires in 30 minutes.</p><p>If you did not request this, you can safely ignore this email.</p>`,
      ctaLabel: 'Reset Password →',
      ctaUrl: resetUrl,
    }),
  });
}

async function sendJoinRequestEmail({ leader, applicant, team, clientUrl }) {
  if (!canSendActivityEmail(leader)) return { sent: false, reason: 'Notifications disabled or no email.' };
  return sendEmail({
    to: leader.email,
    userId: leader._id,
    eventType: 'join_request',
    subject: `New join request for ${team.name}`,
    html: wrapBauhausTemplate({
      heading: `Join request for ${team.name}`,
      bodyHtml: `<p>${escapeHtml(applicant.name)} requested to join your team <strong>${escapeHtml(team.name)}</strong>.</p>`,
      ctaLabel: 'Review Requests →',
      ctaUrl: `${getPrimaryClientUrl(clientUrl)}/teams/${team._id}/requests`,
    }),
  });
}

async function sendJoinDecisionEmail({ user, team, accepted, clientUrl }) {
  if (!canSendActivityEmail(user)) return { sent: false, reason: 'Notifications disabled or no email.' };
  const baseUrl = getPrimaryClientUrl(clientUrl);
  return sendEmail({
    to: user.email,
    userId: user._id,
    eventType: accepted ? 'join_accepted' : 'join_rejected',
    subject: accepted ? `Welcome to ${team.name}!` : `Join request update for ${team.name}`,
    html: wrapBauhausTemplate({
      heading: accepted ? `Accepted into ${team.name}` : `Join request declined`,
      bodyHtml: accepted
        ? `<p>Your request to join <strong>${escapeHtml(team.name)}</strong> has been accepted.</p>`
        : `<p>Your request to join <strong>${escapeHtml(team.name)}</strong> was declined.</p>`,
      ctaLabel: accepted ? 'Open Team →' : 'Browse Teams →',
      ctaUrl: accepted ? `${baseUrl}/teams/${team._id}` : `${baseUrl}/teams`,
    }),
  });
}

async function sendEventRegistrationEmail({ user, event, clientUrl }) {
  if (!canSendActivityEmail(user)) return { sent: false, reason: 'Notifications disabled or no email.' };
  const baseUrl = getPrimaryClientUrl(clientUrl);
  return sendEmail({
    to: user.email,
    userId: user._id,
    eventType: 'event_registered',
    subject: `Registered: ${event.title}`,
    html: wrapBauhausTemplate({
      heading: `You are registered for ${event.title}`,
      bodyHtml: `<p>Submission deadline: <strong>${new Date(event.submissionDeadline).toUTCString()}</strong>.</p>`,
      ctaLabel: 'View Event →',
      ctaUrl: `${baseUrl}/events/${event._id}`,
    }),
  });
}

async function sendSubmissionConfirmationEmail({ members, team, event, submission, clientUrl }) {
  const results = [];
  const baseUrl = getPrimaryClientUrl(clientUrl);
  for (const m of members || []) {
    if (!canSendActivityEmail(m)) continue;
    results.push(
      await sendEmail({
        to: m.email,
        userId: m._id,
        eventType: 'submission_created',
        subject: `Project submitted: ${submission.title}`,
        html: wrapBauhausTemplate({
          heading: 'Project submission confirmed',
          bodyHtml: `<p><strong>${escapeHtml(team.name)}</strong> submitted <strong>${escapeHtml(submission.title)}</strong> to ${escapeHtml(event.title)}.</p>`,
          ctaLabel: 'View Showcase →',
          ctaUrl: `${baseUrl}/showcase`,
        }),
      })
    );
  }
  return results;
}

async function sendScorePublishedEmail({ members, team, submission, clientUrl }) {
  const results = [];
  const baseUrl = getPrimaryClientUrl(clientUrl);
  for (const m of members || []) {
    if (!canSendActivityEmail(m)) continue;
    results.push(
      await sendEmail({
        to: m.email,
        userId: m._id,
        eventType: 'submission_scored',
        subject: `Evaluation updated: ${submission.title}`,
        html: wrapBauhausTemplate({
          heading: 'Submission scored',
          bodyHtml: `<p>${escapeHtml(team.name)}'s project <strong>${escapeHtml(submission.title)}</strong> currently has an average score of <strong>${submission.score}/100</strong>.</p>`,
          ctaLabel: 'View Leaderboard →',
          ctaUrl: `${baseUrl}/showcase`,
        }),
      })
    );
  }
  return results;
}

async function sendDeadlineReminderEmail({ user, event, clientUrl }) {
  if (!canSendActivityEmail(user) || user?.notificationPreferences?.deadlineReminders === false) {
    return { sent: false, reason: 'Deadline reminders disabled.' };
  }
  const baseUrl = getPrimaryClientUrl(clientUrl);
  return sendEmail({
    to: user.email,
    userId: user._id,
    eventType: 'deadline_reminder',
    subject: `24-hour reminder: ${event.title} deadline`,
    html: wrapBauhausTemplate({
      heading: `${event.title} closes soon`,
      bodyHtml: `<p>The submission deadline for <strong>${escapeHtml(event.title)}</strong> is within 24 hours (${new Date(event.submissionDeadline).toUTCString()}).</p>`,
      ctaLabel: 'Open Event →',
      ctaUrl: `${baseUrl}/events/${event._id}`,
    }),
  });
}

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendJoinRequestEmail,
  sendJoinDecisionEmail,
  sendEventRegistrationEmail,
  sendSubmissionConfirmationEmail,
  sendScorePublishedEmail,
  sendDeadlineReminderEmail,
};
