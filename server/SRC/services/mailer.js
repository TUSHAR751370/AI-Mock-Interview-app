const nodemailer = require("nodemailer");

function getTransporterConfig() {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const service = process.env.SMTP_SERVICE || process.env.EMAIL_SERVICE;

  if (!user || !pass) {
    return null;
  }

  if (host) {
    return {
      config: {
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      },
      from:
        process.env.SMTP_FROM ||
        process.env.EMAIL_FROM ||
        `"AI Mock Interview" <${user}>`,
    };
  }

  return {
    config: {
      service: service || "gmail",
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    },
    from:
      process.env.SMTP_FROM ||
      process.env.EMAIL_FROM ||
      `"AI Mock Interview" <${user}>`,
  };
}

function isMailerConfigured() {
  return Boolean(
    process.env.BREVO_API_KEY ||
      process.env.RESEND_API_KEY ||
      getTransporterConfig()
  );
}

async function sendViaBrevo({ to, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail =
    process.env.EMAIL_FROM_ADDRESS ||
    process.env.EMAIL_USER ||
    process.env.SMTP_USER;

  if (!senderEmail) {
    return { sent: false, reason: "MISSING_SENDER_EMAIL" };
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.EMAIL_FROM_NAME || "AI Mock Interview",
        email: senderEmail,
      },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Brevo API ${res.status}: ${errText}`);
  }
  const data = await res.json();
  return { sent: true, messageId: data.messageId || "brevo" };
}

async function sendViaResend({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM ||
    process.env.SMTP_FROM ||
    "AI Mock Interview <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend API ${res.status}: ${errText}`);
  }
  const data = await res.json();
  return { sent: true, messageId: data.id || "resend" };
}

async function sendMail({ to, subject, text, html }) {
  // 1. Prefer HTTPS API providers (works on Render Free Tier port 443!)
  if (process.env.BREVO_API_KEY) {
    try {
      return await sendViaBrevo({ to, subject, text, html });
    } catch (err) {
      console.error("[MAILER] Brevo send failed:", err.message || err);
      return { sent: false, reason: "BREVO_FAILED", error: err.message };
    }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      return await sendViaResend({ to, subject, text, html });
    } catch (err) {
      console.error("[MAILER] Resend send failed:", err.message || err);
      return { sent: false, reason: "RESEND_FAILED", error: err.message };
    }
  }

  // 2. Fallback to Nodemailer SMTP (with fast timeouts so requests never hang)
  const setup = getTransporterConfig();
  if (!setup) {
    return { sent: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  try {
    const transporter = nodemailer.createTransport(setup.config);
    const info = await transporter.sendMail({
      from: setup.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error("[MAILER] SMTP send failed:", err.message || err);
    return { sent: false, reason: "SEND_FAILED", error: err.message };
  }
}

async function sendPasswordResetEmail({
  to,
  name = "there",
  resetUrl,
  expiresInMinutes = 15,
}) {
  const subject = "Reset your AI Mock Interview password";
  const text = `Hi ${name},\n\nWe received a request to reset your password.\nUse the link below within ${expiresInMinutes} minutes:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; color: #111827;">Reset Your Password</h2>
      <p style="color: #374151; font-size: 14px; line-height: 1.5;">
        Hi ${name}, we received a request to reset your AI Mock Interview password.
        This link expires in <strong>${expiresInMinutes} minutes</strong>.
      </p>
      <div style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold; font-size: 14px;">
          Reset Password
        </a>
      </div>
      <p style="color: #6b7280; font-size: 12px; word-break: break-all;">
        Or copy and paste this link into your browser:<br />
        <a href="${resetUrl}" style="color: #2563eb;">${resetUrl}</a>
      </p>
      <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;
  return sendMail({ to, subject, text, html });
}

async function sendVerificationEmail({ to, name = "there", verificationUrl }) {
  const subject = "Verify your AI Mock Interview account";
  const text = `Hi ${name},\n\nWelcome! Please verify your email address using the link below (valid for 24 hours):\n${verificationUrl}\n\nIf you did not create this account, you can ignore this email.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; color: #111827;">Verify Your Email</h2>
      <p style="color: #374151; font-size: 14px; line-height: 1.5;">
        Hi ${name}, thanks for signing up for AI Mock Interview! Click the button below to verify your email address (valid for <strong>24 hours</strong>).
      </p>
      <div style="margin: 24px 0;">
        <a href="${verificationUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold; font-size: 14px;">
          Verify Email
        </a>
      </div>
      <p style="color: #6b7280; font-size: 12px; word-break: break-all;">
        Or copy and paste this link into your browser:<br />
        <a href="${verificationUrl}" style="color: #2563eb;">${verificationUrl}</a>
      </p>
    </div>
  `;
  return sendMail({ to, subject, text, html });
}

module.exports = {
  isMailerConfigured,
  sendMail,
  sendPasswordResetEmail,
  sendVerificationEmail,
};
