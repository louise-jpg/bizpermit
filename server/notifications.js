import nodemailer from 'nodemailer';

function createId(prefix = 'log') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeRecipientList(value) {
  const items = Array.isArray(value) ? value : String(value || '').split(',');

  return [...new Set(items.map((item) => String(item || '').trim()).filter(Boolean))];
}

function getGmailOauthMailerConfig() {
  const user = String(process.env.GMAIL_SENDER_EMAIL || process.env.MAIL_FROM_EMAIL || '').trim();
  const clientId = String(process.env.GMAIL_OAUTH_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GMAIL_OAUTH_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const refreshToken = String(process.env.GMAIL_OAUTH_REFRESH_TOKEN || process.env.GOOGLE_REFRESH_TOKEN || '').trim();

  if (!user || !clientId || !clientSecret || !refreshToken) {
    return null;
  }

  return {
    provider: 'gmail-oauth2',
    fromEmail: user,
    transport: {
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user,
        clientId,
        clientSecret,
        refreshToken,
      },
    },
  };
}

function getSmtpMailerConfig() {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 0);
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();

  if (!host || !port || !user || !pass) {
    return null;
  }

  return {
    provider: 'smtp',
    fromEmail: String(process.env.MAIL_FROM_EMAIL || user).trim(),
    transport: {
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
    },
  };
}

function getMailerConfig() {
  return getGmailOauthMailerConfig() || getSmtpMailerConfig();
}

export function getNotificationRuntimeConfig() {
  const mailerConfig = getMailerConfig();

  return {
    emailAutomationEnabled: Boolean(mailerConfig),
    emailProvider: mailerConfig?.provider || 'not-configured',
    emailSender: mailerConfig?.fromEmail || '',
    cloudflaredReady: true,
  };
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatReadableDate(value) {
  if (!value) return 'Not yet scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function getApplicationTypeLabel(application) {
  return application?.applicationTypes?.length
    ? application.applicationTypes.join(', ')
    : 'Application';
}

function getExpiryValue(application) {
  return (
    application.expiryDate ||
    application.expiry_date ||
    application.permitExpiryDate ||
    application.renewalDueDate ||
    application.validUntil ||
    application.expirationDate ||
    null
  );
}

function getDaysLeft(expiryValue) {
  if (!expiryValue) return null;

  const date = new Date(expiryValue);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  return Math.ceil((date - today) / (1000 * 60 * 60 * 24));
}

function createEmailTemplate({ heading, intro, application, extraLines = [], cta = '' }) {
  const summaryLines = [
    `Queue Number: ${application.queueNumber}`,
    `Business Name: ${application.businessName}`,
    `Application Type: ${getApplicationTypeLabel(application)}`,
    `Status: ${application.status}`,
    `Schedule: ${formatReadableDate(application.scheduleDate)}${application.timeSlot ? ` · ${application.timeSlot}` : ''}`,
    `Permit Expiry: ${formatReadableDate(getExpiryValue(application))}`,
    ...extraLines.filter(Boolean),
  ];

  const text = [heading, '', intro, '', ...summaryLines, '', cta || 'Please log in to BizPermit for the latest record details.']
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2937; line-height: 1.6;">
      <h2 style="margin-bottom: 8px; color: #111827;">${escapeHtml(heading)}</h2>
      <p style="margin-top: 0;">${escapeHtml(intro)}</p>
      <div style="border: 1px solid #dbe3ee; border-radius: 16px; padding: 16px; background: #f8fbff;">
        ${summaryLines
          .map(
            (line) =>
              `<div style="margin-bottom: 8px;"><strong>${escapeHtml(
                String(line).split(':')[0]
              )}:</strong> ${escapeHtml(String(line).split(':').slice(1).join(':').trim())}</div>`
          )
          .join('')}
      </div>
      <p style="margin-top: 16px;">${escapeHtml(
        cta || 'Please log in to BizPermit for the latest record details.'
      )}</p>
    </div>
  `;

  return { text, html };
}

async function sendEmail({ to, subject, text, html }) {
  const recipients = normalizeRecipientList(to);
  const mailerConfig = getMailerConfig();

  if (!recipients.length) {
    return {
      status: 'skipped',
      reason: 'No email recipients were provided.',
      provider: 'not-configured',
    };
  }

  if (!mailerConfig) {
    return {
      status: 'skipped',
      reason:
        'Email automation is not configured yet. Add Gmail OAuth or SMTP settings to enable real sending.',
      provider: 'not-configured',
    };
  }

  const transporter = nodemailer.createTransport(mailerConfig.transport);
  const fromName = String(process.env.MAIL_FROM_NAME || 'BizPermit').trim() || 'BizPermit';

  try {
    const info = await transporter.sendMail({
      from: `${fromName} <${mailerConfig.fromEmail}>`,
      to: recipients.join(', '),
      subject,
      text,
      html,
    });

    return {
      status: 'sent',
      reason: '',
      provider: mailerConfig.provider,
      messageId: info.messageId || '',
    };
  } catch (error) {
    return {
      status: 'failed',
      reason: error instanceof Error ? error.message : 'Email delivery failed.',
      provider: mailerConfig.provider,
    };
  }
}

function createNotificationLogEntry({
  type,
  recipient,
  subject,
  status,
  message,
  provider,
  application,
  metadata = {},
}) {
  return {
    id: createId('notification'),
    type,
    channel: 'email',
    recipient,
    subject,
    status,
    message,
    provider,
    applicationId: application?.id || null,
    queueNumber: application?.queueNumber || '',
    businessName: application?.businessName || '',
    createdAt: new Date().toISOString(),
    metadata,
  };
}

function appendNotificationLog(data, entry) {
  data.notificationLog = [entry, ...(data.notificationLog || [])].slice(0, 250);
}

async function sendNotificationAndLog({ data, application, type, to, subject, template, metadata = {} }) {
  const recipients = normalizeRecipientList(to);
  const result = await sendEmail({
    to: recipients,
    subject,
    text: template.text,
    html: template.html,
  });

  const entry = createNotificationLogEntry({
    type,
    recipient: recipients.join(', '),
    subject,
    status: result.status,
    message: result.reason || 'Notification processed.',
    provider: result.provider,
    application,
    metadata,
  });

  appendNotificationLog(data, entry);
  return entry;
}

function buildOwnerSubmissionTemplate(application) {
  return createEmailTemplate({
    heading: 'Application Submitted Successfully',
    intro:
      'Your business permit application has been received by BizPermit and is now queued for staff review.',
    application,
    cta: 'You may monitor the status, schedule, and remarks from your BizPermit owner dashboard.',
  });
}

function buildStaffSubmissionTemplate(application) {
  return createEmailTemplate({
    heading: 'New Application Received',
    intro:
      'A new business permit application was submitted and is ready for staff review in the processing board.',
    application,
    extraLines: [`Owner: ${application.ownerName || application.ownerEmail || 'Business Owner'}`],
    cta: 'Open the staff dashboard to review the application details and continue the workflow.',
  });
}

function buildStatusTemplate(type, application) {
  const expiryValue = getExpiryValue(application);

  if (type === 'under-review') {
    return createEmailTemplate({
      heading: 'Your Application is Under Review',
      intro:
        'The staff has started evaluating your application. Please watch your BizPermit dashboard for schedule updates and remarks.',
      application,
      extraLines: [application.statusRemarks ? `Remarks: ${application.statusRemarks}` : ''],
    });
  }

  if (type === 'for-revision') {
    return createEmailTemplate({
      heading: 'Your Application Needs Revision',
      intro:
        'The staff requested additional corrections or documents before the permit can move forward.',
      application,
      extraLines: [application.statusRemarks ? `Revision Notes: ${application.statusRemarks}` : ''],
      cta: 'Please review the remarks in BizPermit, update your documents, and resubmit the required information.',
    });
  }

  if (type === 'approved') {
    return createEmailTemplate({
      heading: 'Your Permit Application was Approved',
      intro:
        'Congratulations. Your permit application has been approved and the record is now active in BizPermit.',
      application,
      extraLines: [
        expiryValue ? `Renewal Due / Expiry: ${formatReadableDate(expiryValue)}` : 'Expiry date will be updated soon.',
        application.statusRemarks ? `Approval Notes: ${application.statusRemarks}` : '',
      ],
      cta: 'Keep your permit details updated and watch for renewal reminders as the expiry date approaches.',
    });
  }

  if (type === 'rejected') {
    return createEmailTemplate({
      heading: 'Your Permit Application was Rejected',
      intro:
        'The application could not be approved in its current state. Please review the remarks for the reason and next steps.',
      application,
      extraLines: [application.statusRemarks ? `Remarks: ${application.statusRemarks}` : ''],
      cta: 'You may contact the permit office or prepare a new corrected submission when ready.',
    });
  }

  if (type === 'schedule-updated') {
    return createEmailTemplate({
      heading: 'Your Application Schedule was Updated',
      intro:
        'The staff updated your permit processing schedule. Please take note of the new appointment details below.',
      application,
      extraLines: [application.statusRemarks ? `Remarks: ${application.statusRemarks}` : ''],
    });
  }

  return createEmailTemplate({
    heading: 'Application Record Updated',
    intro: 'Your BizPermit application record was updated by the permit office.',
    application,
    extraLines: [application.statusRemarks ? `Remarks: ${application.statusRemarks}` : ''],
  });
}

function buildRenewalReminderTemplate(application) {
  const expiryValue = getExpiryValue(application);
  const daysLeft = getDaysLeft(expiryValue);
  const renewalMessage =
    daysLeft !== null && daysLeft < 0
      ? `The permit already expired ${Math.abs(daysLeft)} day(s) ago.`
      : daysLeft === 0
      ? 'The permit expires today.'
      : `The permit will expire in ${daysLeft} day(s).`;

  return createEmailTemplate({
    heading: 'Permit Renewal Reminder',
    intro:
      'BizPermit is sending an automated reminder so you can renew your business permit before it becomes overdue.',
    application,
    extraLines: [renewalMessage],
    cta: 'Log in to BizPermit and prepare your renewal submission as soon as possible.',
  });
}

function findRecentReminderLog(data, application, recipient) {
  const logs = data.notificationLog || [];
  const recipientKey = String(recipient || '').trim().toLowerCase();

  return logs.find((entry) => {
    if (entry.type !== 'renewal-reminder') {
      return false;
    }

    if (entry.applicationId !== application.id) {
      return false;
    }

    if (String(entry.recipient || '').trim().toLowerCase() !== recipientKey) {
      return false;
    }

    const createdAt = new Date(entry.createdAt || 0);
    if (Number.isNaN(createdAt.getTime())) {
      return false;
    }

    const now = new Date();
    const diffMs = now.getTime() - createdAt.getTime();
    return diffMs < 7 * 24 * 60 * 60 * 1000;
  });
}

export async function notifyOnApplicationCreated(data, application) {
  const ownerEmail = String(application.ownerEmail || application.formData?.ownerEmail || '').trim();
  const staffRecipients = (data.users || [])
    .filter((user) => user.role === 'staff' && user.status === 'active' && user.email)
    .map((user) => user.email);

  if (ownerEmail) {
    await sendNotificationAndLog({
      data,
      application,
      type: 'application-submitted',
      to: ownerEmail,
      subject: `BizPermit Submission Received - ${application.queueNumber}`,
      template: buildOwnerSubmissionTemplate(application),
      metadata: { audience: 'owner' },
    });
  }

  if (staffRecipients.length) {
    await sendNotificationAndLog({
      data,
      application,
      type: 'staff-submission-alert',
      to: staffRecipients,
      subject: `New BizPermit Application - ${application.queueNumber}`,
      template: buildStaffSubmissionTemplate(application),
      metadata: { audience: 'staff' },
    });
  }
}

function determineUpdateNotificationType(previousApplication, updatedApplication) {
  if (!previousApplication) {
    return null;
  }

  if (previousApplication.status !== updatedApplication.status) {
    if (updatedApplication.status === 'Under Review') return 'under-review';
    if (updatedApplication.status === 'For Revision') return 'for-revision';
    if (updatedApplication.status === 'Approved') return 'approved';
    if (updatedApplication.status === 'Rejected') return 'rejected';
    return 'record-updated';
  }

  if (
    previousApplication.scheduleDate !== updatedApplication.scheduleDate ||
    previousApplication.timeSlot !== updatedApplication.timeSlot
  ) {
    return 'schedule-updated';
  }

  return null;
}

export async function notifyOnApplicationUpdated(data, previousApplication, updatedApplication) {
  const ownerEmail = String(
    updatedApplication.ownerEmail || updatedApplication.formData?.ownerEmail || ''
  ).trim();
  const type = determineUpdateNotificationType(previousApplication, updatedApplication);

  if (!ownerEmail || !type) {
    return;
  }

  const subjectByType = {
    'under-review': `BizPermit Review Started - ${updatedApplication.queueNumber}`,
    'for-revision': `BizPermit Revision Needed - ${updatedApplication.queueNumber}`,
    approved: `BizPermit Approved - ${updatedApplication.queueNumber}`,
    rejected: `BizPermit Rejected - ${updatedApplication.queueNumber}`,
    'schedule-updated': `BizPermit Schedule Update - ${updatedApplication.queueNumber}`,
    'record-updated': `BizPermit Record Update - ${updatedApplication.queueNumber}`,
  };

  await sendNotificationAndLog({
    data,
    application: updatedApplication,
    type,
    to: ownerEmail,
    subject: subjectByType[type] || `BizPermit Update - ${updatedApplication.queueNumber}`,
    template: buildStatusTemplate(type, updatedApplication),
    metadata: { audience: 'owner', previousStatus: previousApplication.status },
  });
}

export async function runRenewalReminderSweep(data) {
  const applications = Array.isArray(data.applications) ? data.applications : [];
  let processed = 0;

  for (const application of applications) {
    if (application.status !== 'Approved') {
      continue;
    }

    const ownerEmail = String(application.ownerEmail || application.formData?.ownerEmail || '').trim();
    const expiryValue = getExpiryValue(application);
    const daysLeft = getDaysLeft(expiryValue);

    if (!ownerEmail || expiryValue === null || daysLeft === null) {
      continue;
    }

    if (daysLeft > 30) {
      continue;
    }

    if (findRecentReminderLog(data, application, ownerEmail)) {
      continue;
    }

    await sendNotificationAndLog({
      data,
      application,
      type: 'renewal-reminder',
      to: ownerEmail,
      subject: `BizPermit Renewal Reminder - ${application.queueNumber}`,
      template: buildRenewalReminderTemplate(application),
      metadata: {
        audience: 'owner',
        expiryDate: expiryValue,
        daysLeft,
      },
    });

    processed += 1;
  }

  return processed;
}

export async function sendVerificationCodeEmail(data, { email, name = '', code, purpose = 'signup' }) {
  const recipient = String(email || '').trim();
  const normalizedCode = String(code || '').trim();

  if (!recipient || !normalizedCode) {
    return {
      status: 'skipped',
      reason: 'Verification email requires both a recipient and a code.',
      provider: 'not-configured',
    };
  }

  const intro =
    purpose === 'signin'
      ? `Use the verification code below to continue signing in to BizPermit${name ? `, ${name}` : ''}.`
      : `Use the verification code below to finish creating your BizPermit account${name ? `, ${name}` : ''}.`;

  const subject =
    purpose === 'signin' ? 'BizPermit Sign-In Verification Code' : 'BizPermit Verification Code';

  const text = [
    'BizPermit Verification Code',
    '',
    intro,
    '',
    `Verification Code: ${normalizedCode}`,
    'This code expires in 10 minutes.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2937; line-height: 1.6;">
      <h2 style="margin-bottom: 8px; color: #111827;">BizPermit Verification Code</h2>
      <p style="margin-top: 0;">${escapeHtml(intro)}</p>
      <div style="display: inline-block; margin: 12px 0; padding: 14px 18px; border-radius: 14px; border: 1px solid #dbe3ee; background: #f8fbff; font-size: 28px; font-weight: 700; letter-spacing: 6px;">${escapeHtml(normalizedCode)}</div>
      <p style="margin-top: 8px;">This code expires in 10 minutes.</p>
    </div>
  `;

  const result = await sendEmail({
    to: recipient,
    subject,
    text,
    html,
  });

  appendNotificationLog(
    data,
    createNotificationLogEntry({
      type: purpose === 'signin' ? 'signin-verification-code' : 'signup-verification-code',
      recipient,
      subject,
      status: result.status,
      message: result.reason || 'Verification code processed.',
      provider: result.provider,
      metadata: {
        purpose,
        codePreview: `${normalizedCode.slice(0, 2)}****`,
        messageId: result.messageId || '',
      },
    })
  );

  return result;
}
