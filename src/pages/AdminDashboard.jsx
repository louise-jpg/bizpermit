import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import EmptyState from '../components/EmptyState';
import StatCard from '../components/StatCard';
import { useAppContext } from '../context/AppContext';
import { useConfirmation } from '../components/ConfirmModal';
import {
  formatDate,
  formatDateTime,
  getModeDescription,
  getModeLabel,
  getRecentActivity,
  getStatusCounts,
  safeValue,
} from '../utils/appUtils';
import AnalyticsSection from '../components/AnalyticsSection';
import DownloadCenterNotice from '../components/DownloadCenterNotice';

function addDays(dateValue, days) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setDate(date.getDate() + days);
  return date;
}

function getPermitExpiryDate(application) {
  const directExpiry =
    application.expiryDate ||
    application.expiry_date ||
    application.permitExpiryDate ||
    application.renewalDueDate ||
    application.validUntil ||
    application.expirationDate;

  if (directExpiry) {
    const directDate = new Date(directExpiry);
    return Number.isNaN(directDate.getTime()) ? null : directDate;
  }

  if (application.status === 'Approved') {
    const referenceDate =
      application.approvedAt ||
      application.approved_at ||
      application.updatedAt ||
      application.updated_at ||
      application.scheduleDate ||
      application.schedule_date ||
      application.createdAt ||
      application.created_at;

    return referenceDate ? addDays(referenceDate, 365) : null;
  }

  return null;
}

function getDaysLeft(dateValue) {
  if (!dateValue) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(dateValue);
  target.setHours(0, 0, 0, 0);

  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function getComplianceInfo(application) {
  const expiryDate = getPermitExpiryDate(application);
  const daysLeft = getDaysLeft(expiryDate);

  if (!expiryDate || daysLeft === null) {
    return {
      expiryDate: null,
      daysLeft: null,
      label: 'No Expiry Set',
      tone: '#64748b',
      bg: '#f8fafc',
    };
  }

  if (daysLeft < 0) {
    return {
      expiryDate,
      daysLeft,
      label: 'Expired',
      tone: '#b91c1c',
      bg: '#fef2f2',
    };
  }

  if (daysLeft <= 30) {
    return {
      expiryDate,
      daysLeft,
      label: 'Expiring Soon',
      tone: '#b45309',
      bg: '#fffbeb',
    };
  }

  return {
    expiryDate,
    daysLeft,
    label: 'Active',
    tone: '#166534',
    bg: '#f0fdf4',
  };
}

function buildComplianceSummary(applications) {
  return applications.reduce(
    (summary, application) => {
      const info = getComplianceInfo(application);

      if (info.label === 'Active') summary.active += 1;
      if (info.label === 'Expiring Soon') summary.expiringSoon += 1;
      if (info.label === 'Expired') summary.expired += 1;
      if (info.label === 'No Expiry Set') summary.noExpirySet += 1;

      return summary;
    },
    {
      active: 0,
      expiringSoon: 0,
      expired: 0,
      noExpirySet: 0,
    }
  );
}

function getAttentionNeeded(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }))
    .filter(
      (application) =>
        application.status === 'For Revision' ||
        application.status === 'Rejected' ||
        application.compliance.label === 'Expired' ||
        application.compliance.label === 'Expiring Soon' ||
        (application.status === 'Approved' && application.compliance.label === 'No Expiry Set')
    )
    .slice(0, 6);
}

function getUpcomingDeadlines(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }))
    .filter((application) => application.compliance.expiryDate)
    .sort(
      (left, right) => new Date(left.compliance.expiryDate) - new Date(right.compliance.expiryDate)
    )
    .slice(0, 6);
}

function getDaysLeftLabel(daysLeft) {
  if (daysLeft === null) {
    return 'Not set';
  }

  if (daysLeft < 0) {
    return `${Math.abs(daysLeft)} day(s) overdue`;
  }

  if (daysLeft === 0) {
    return 'Due today';
  }

  return `${daysLeft} day(s) left`;
}

const adminFeatureIdeas = [
  {
    title: 'Account Provisioning',
    description:
      'Admin creates staff or administrator accounts, resets passwords, and keeps access control organized for deployment.',
  },
  {
    title: 'Operational Notices',
    description:
      'Admin publishes public announcements and staff reminders so guidance stays centralized and easy to update.',
  },
  {
    title: 'Compliance Oversight',
    description:
      'Admin tracks expiring, expired, and no-expiry permits to monitor whether staff actions are keeping owner reminders accurate.',
  },
  {
    title: 'Reports for Defense',
    description:
      'Admin reports provide an at-a-glance explanation of adoption, queue health, and permit compliance during panel presentations.',
  },
];

export default function AdminDashboard() {
  const {
    applications,
    dataMode,
    notificationLog,
    runtime,
    settings,
    updateSystemSettings,
    users,
  } = useAppContext();
  const { requestConfirmation, confirmationDialog } = useConfirmation();
  const [staffReminderDraft, setStaffReminderDraft] = useState(settings.staffActionReminder);
  const [announcementDraft, setAnnouncementDraft] = useState(settings.publicAnnouncement);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStaffReminderDraft(settings.staffActionReminder);
    setAnnouncementDraft(settings.publicAnnouncement);
  }, [settings]);

  const statusCounts = getStatusCounts(applications);
  const recentActivity = getRecentActivity(applications, 8);
  const complianceSummary = buildComplianceSummary(applications);
  const attentionNeeded = getAttentionNeeded(applications);
  const upcomingDeadlines = getUpcomingDeadlines(applications);
  const recentNotificationLog = (notificationLog || []).slice(0, 6);

  const activeQueue =
    statusCounts.Pending + statusCounts['Under Review'] + statusCounts['For Revision'];

  const complianceTrackedTotal =
    complianceSummary.active + complianceSummary.expiringSoon + complianceSummary.expired;

  const complianceRate =
    complianceTrackedTotal > 0
      ? Math.round((complianceSummary.active / complianceTrackedTotal) * 100)
      : 0;

  async function handleSaveSettings() {
    const confirmed = await requestConfirmation({
      title: 'Save admin controls?',
      message: 'The staff reminder and public announcement banner will be updated across the system.',
      confirmLabel: 'Yes, Save',
      cancelLabel: 'No',
      variant: 'primary',
    });

    if (!confirmed) {
      return;
    }

    try {
      setSaving(true);
      setFeedback('');
      await updateSystemSettings({
        staffActionReminder: staffReminderDraft,
        publicAnnouncement: announcementDraft,
      });
      setFeedback('Admin settings updated successfully.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Unable to save admin settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout
      role="admin"
      title="Admin Dashboard"
      subtitle="Monitor system usage, compliance health, staff guidance, and public-facing notices from one workspace."
    >
      <div className="grid-4">
        <StatCard label="Users" value={users.length} caption="Configured user accounts" />
        <StatCard label="Applications" value={applications.length} caption="Total records in the system" />
        <StatCard label="Active Queue" value={activeQueue} caption="Items that still need action" />
        <StatCard label="Compliance Rate" value={`${complianceRate}%`} caption="Active permits out of tracked permits" />
      </div>

      <div className="grid-4" style={{ marginTop: '20px' }}>
        <StatCard label="Active Permits" value={complianceSummary.active} caption="Healthy and valid permits" />
        <StatCard label="Expiring Soon" value={complianceSummary.expiringSoon} caption="Due within 30 days" />
        <StatCard label="Expired" value={complianceSummary.expired} caption="Needs urgent renewal attention" />
        <StatCard label="No Expiry Set" value={complianceSummary.noExpirySet} caption="Records missing expiry dates" />
      </div>



      <AnalyticsSection
        applications={applications}
        title="Admin Analytics"
        subtitle="The bar graphs support management review for application volume, permit health, approval performance, and monthly trend."
      />

      <DownloadCenterNotice
        to="/admin/downloads"
        title="Admin Download Menu"
        description="The CSV files now stay in a separate Downloads menu so management can export summary, status, type, trend, successful, unsuccessful, and detailed reports from one dedicated place."
      />

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">Deployment Mode</h3>
          <div className="detail-stack">
            <div className="detail-item">
              <span>Current Mode</span>
              <strong>{getModeLabel(dataMode)}</strong>
            </div>
            <div className="detail-item">
              <span>Meaning</span>
              <strong>{getModeDescription(dataMode)}</strong>
            </div>
            <div className="detail-item">
              <span>Recommended Setup</span>
              <strong>
                Build the client, run the Node server on port 4000, then expose it through cloudflared so one free public link serves both the UI and API.
              </strong>
            </div>
          </div>
        </section>

        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Admin Control Center</h3>
              <p className="section-description">
                These messages are shown in staff and public views, so admin can keep instructions aligned.
              </p>
            </div>
            <div className="action-row compact">
              <Link className="secondary-btn" to="/admin/users">
                Manage Users
              </Link>
              <Link className="secondary-btn" to="/admin/reports">
                Open Reports
              </Link>
            </div>
          </div>

          <label className="form-field">
            <span>Staff Action Reminder</span>
            <textarea
              rows="4"
              value={staffReminderDraft}
              onChange={(event) => setStaffReminderDraft(event.target.value)}
              placeholder="Instruction shown on the staff dashboard"
            />
          </label>

          <label className="form-field">
            <span>Public Announcement Banner</span>
            <textarea
              rows="4"
              value={announcementDraft}
              onChange={(event) => setAnnouncementDraft(event.target.value)}
              placeholder="Announcement shown on the main page and owner dashboard"
            />
          </label>

          {feedback ? (
            <div
              style={{
                marginTop: '12px',
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#f8fafc',
                fontWeight: 600,
              }}
            >
              {feedback}
            </div>
          ) : null}

          <div className="action-row" style={{ marginTop: '12px' }}>
            <button type="button" className="primary-btn" onClick={handleSaveSettings} disabled={saving}>
              {saving ? 'Saving...' : 'Save Admin Controls'}
            </button>
          </div>
        </section>
      </div>

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">Priority Alerts</h3>
          {attentionNeeded.length === 0 ? (
            <EmptyState
              title="No urgent alerts"
              description="Problem records, expiring permits, and missing expiry dates will appear here."
            />
          ) : (
            <div className="activity-list">
              {attentionNeeded.map((application) => (
                <div key={application.id} className="activity-item">
                  <div>
                    <strong>{application.businessName}</strong>
                    <div className="table-subtext">{application.queueNumber}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong style={{ color: application.compliance.tone }}>
                      {application.compliance.label === 'No Expiry Set'
                        ? 'Approved / No Expiry'
                        : application.compliance.label}
                    </strong>
                    <div className="table-subtext">{safeValue(application.status)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="section-card">
          <h3 className="section-title">Upcoming Permit Deadlines</h3>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No tracked deadlines yet"
              description="Approved permits with expiry dates will appear here."
            />
          ) : (
            <div className="metric-list">
              {upcomingDeadlines.map((application) => (
                <div key={application.id} className="metric-row">
                  <div>
                    <strong>{application.businessName}</strong>
                    <div className="table-subtext">{formatDate(application.compliance.expiryDate)}</div>
                  </div>
                  <strong>{getDaysLeftLabel(application.compliance.daysLeft)}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">Recommended Admin Functions</h3>
          <div className="detail-stack">
            {adminFeatureIdeas.map((item) => (
              <div key={item.title} className="detail-item" style={{ display: 'block' }}>
                <span style={{ display: 'block', marginBottom: '6px' }}>{item.title}</span>
                <strong>{item.description}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="section-card">
          <h3 className="section-title">Authentication & Email Automation</h3>
          <div className="detail-stack">
            <div className="detail-item">
              <span>Google Sign-In</span>
              <strong>{runtime.googleAuthEnabled ? 'Configured' : 'Waiting for Google Client ID'}</strong>
            </div>
            <div className="detail-item">
              <span>Email Automation</span>
              <strong>
                {runtime.emailAutomationEnabled
                  ? `Active via ${safeValue(runtime.emailProvider)}`
                  : 'Waiting for Gmail OAuth or SMTP setup'}
              </strong>
            </div>
            <div className="detail-item">
              <span>Sender Address</span>
              <strong>{safeValue(runtime.emailSender, 'Not configured')}</strong>
            </div>
            <div className="detail-item">
              <span>Capstone Benefit</span>
              <strong>
                Staff can update statuses normally while BizPermit sends owner notifications and renewal reminders automatically.
              </strong>
            </div>
          </div>
        </section>
      </div>

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">System Summary</h3>
          <div className="metric-list">
            {Object.entries(statusCounts).map(([status, count]) => (
              <div key={status} className="metric-row">
                <span>{status}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="section-card">
          <h3 className="section-title">Recent Notification Log</h3>
          {recentNotificationLog.length === 0 ? (
            <EmptyState
              title="No notification activity yet"
              description="Email automation logs will appear here after submissions, status changes, and renewal reminders."
            />
          ) : (
            <div className="activity-list compact">
              {recentNotificationLog.map((entry) => (
                <div key={entry.id} className="activity-item">
                  <div>
                    <strong>{safeValue(entry.type)}</strong>
                    <div className="table-subtext">
                      {safeValue(entry.queueNumber, 'No Queue')} · {safeValue(entry.recipient, 'No Recipient')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong>{safeValue(entry.status)}</strong>
                    <div className="table-subtext">{formatDateTime(entry.createdAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="section-card">
        <h3 className="section-title">Recent System Activity</h3>
        {recentActivity.length === 0 ? (
          <EmptyState title="No activity yet" description="Timeline entries will appear after submissions and status updates." />
        ) : (
          <div className="activity-list">
            {recentActivity.map((entry) => (
              <div key={entry.id} className="activity-item">
                <div>
                  <strong>{entry.status}</strong>
                  <div className="table-subtext">
                    {entry.queueNumber} · {entry.businessName}
                  </div>
                </div>
                <div>{safeValue(entry.note)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
      {confirmationDialog}
    </DashboardLayout>
  );
}
