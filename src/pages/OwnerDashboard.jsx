import { Link } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import EmptyState from "../components/EmptyState";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useAppContext } from "../context/AppContext";
import {
  formatDate,
  formatDateTime,
  getApplicationTypeLabel,
  getOwnerApplications,
  getRecentActivity,
  getStatusCounts,
  safeValue,
} from "../utils/appUtils";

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

  if (application.status === "Approved") {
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
      label: "No Expiry Set",
      tone: "#64748b",
      bg: "#f8fafc",
    };
  }

  if (daysLeft < 0) {
    return {
      expiryDate,
      daysLeft,
      label: "Expired",
      tone: "#b91c1c",
      bg: "#fef2f2",
    };
  }

  if (daysLeft <= 30) {
    return {
      expiryDate,
      daysLeft,
      label: "Expiring Soon",
      tone: "#b45309",
      bg: "#fffbeb",
    };
  }

  return {
    expiryDate,
    daysLeft,
    label: "Active",
    tone: "#166534",
    bg: "#f0fdf4",
  };
}

function buildComplianceSummary(applications) {
  return applications.reduce(
    (summary, application) => {
      const info = getComplianceInfo(application);

      if (info.label === "Active") summary.active += 1;
      if (info.label === "Expiring Soon") summary.expiringSoon += 1;
      if (info.label === "Expired") summary.expired += 1;
      if (info.label === "No Expiry Set") summary.noExpirySet += 1;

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

function getUpcomingDeadlines(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }))
    .filter((application) => application.compliance.expiryDate)
    .sort(
      (left, right) =>
        new Date(left.compliance.expiryDate) -
        new Date(right.compliance.expiryDate)
    )
    .slice(0, 5);
}

function getReminderItems(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }))
    .filter(
      (application) =>
        application.compliance.label === "Expiring Soon" ||
        application.compliance.label === "Expired" ||
        application.compliance.label === "No Expiry Set"
    )
    .slice(0, 4);
}

function getDaysLeftLabel(daysLeft) {
  if (daysLeft === null) {
    return "Set an expiry date";
  }

  if (daysLeft < 0) {
    return `${Math.abs(daysLeft)} day(s) overdue`;
  }

  if (daysLeft === 0) {
    return "Due today";
  }

  return `${daysLeft} day(s) left`;
}

export default function OwnerDashboard() {
  const { applications, currentUser, publicAnnouncement } = useAppContext();
  const ownerApplications = getOwnerApplications(applications, currentUser);
  const statusCounts = getStatusCounts(ownerApplications);
  const latestApplication = ownerApplications[0];
  const recentActivity = getRecentActivity(ownerApplications, 4);

  const complianceSummary = buildComplianceSummary(ownerApplications);
  const upcomingDeadlines = getUpcomingDeadlines(ownerApplications);
  const reminders = getReminderItems(ownerApplications);

  return (
    <DashboardLayout
      role="owner"
      title="Owner Dashboard"
      subtitle="Track your applications, renewal deadlines, and compliance status in one place."
    >
      {publicAnnouncement ? (
        <section className="section-card" style={{ marginBottom: '20px', background: '#eff6ff' }}>
          <h3 className="section-title">Advisory</h3>
          <p style={{ margin: 0, color: '#1e293b' }}>{publicAnnouncement}</p>
        </section>
      ) : null}

      <div className="grid-4">
        <StatCard
          label="Total Applications"
          value={ownerApplications.length}
          caption="All records saved in the system"
        />
        <StatCard
          label="Active Permits"
          value={complianceSummary.active}
          caption="Permits with enough remaining validity"
        />
        <StatCard
          label="Expiring Soon"
          value={complianceSummary.expiringSoon}
          caption="Permits due within 30 days"
        />
        <StatCard
          label="Needs Action"
          value={
            statusCounts["For Revision"] +
            statusCounts.Rejected +
            complianceSummary.expired +
            complianceSummary.noExpirySet
          }
          caption="Applications or permits that require follow-up"
        />
      </div>

      <div className="split-layout">
        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Renewal Reminders</h3>
              <p className="section-description">
                This panel highlights urgent permit actions and expiring records.
              </p>
            </div>
            <Link className="primary-btn" to="/owner/new-application">
              Renew / Apply Now
            </Link>
          </div>

          {reminders.length === 0 ? (
            <EmptyState
              title="No urgent reminders"
              description="Your permit alerts will show here once expiry dates are available."
            />
          ) : (
            <div className="metric-list">
              {reminders.map((application) => (
                <div
                  key={application.id}
                  className="metric-row"
                  style={{
                    background: application.compliance.bg,
                    borderRadius: "14px",
                    padding: "14px 16px",
                    marginBottom: "10px",
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <strong>{application.businessName}</strong>
                    <div className="table-subtext">
                      {application.queueNumber} ·{" "}
                      {getApplicationTypeLabel(application)}
                    </div>
                    <div className="table-subtext">
                      Expiry:{" "}
                      {application.compliance.expiryDate
                        ? formatDate(application.compliance.expiryDate)
                        : "Not yet set"}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <strong style={{ color: application.compliance.tone }}>
                      {application.compliance.label}
                    </strong>
                    <div className="table-subtext">
                      {getDaysLeftLabel(application.compliance.daysLeft)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="section-card">
          <h3 className="section-title">Compliance Snapshot</h3>
          <div className="metric-list">
            <div className="metric-row">
              <span>Active</span>
              <strong>{complianceSummary.active}</strong>
            </div>
            <div className="metric-row">
              <span>Expiring Soon</span>
              <strong>{complianceSummary.expiringSoon}</strong>
            </div>
            <div className="metric-row">
              <span>Expired</span>
              <strong>{complianceSummary.expired}</strong>
            </div>
            <div className="metric-row">
              <span>No Expiry Set</span>
              <strong>{complianceSummary.noExpirySet}</strong>
            </div>
          </div>

          <div
            style={{
              marginTop: "16px",
              padding: "14px 16px",
              borderRadius: "14px",
              background: "#f8fafc",
            }}
          >
            <div className="table-subtext" style={{ marginBottom: "8px" }}>
              Quick tip
            </div>
            <strong>
              Add permit expiry dates in the staff/admin side to make renewal
              monitoring fully accurate.
            </strong>
          </div>
        </section>
      </div>

      <div className="split-layout">
        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Upcoming Permit Deadlines</h3>
              <p className="section-description">
                A simple deadline tracker makes the dashboard look smarter
                during defense.
              </p>
            </div>
            <Link className="secondary-btn" to="/owner/reports">
              View All Records
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No tracked deadlines yet"
              description="Approved permits with expiry dates will appear here."
            />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Business</th>
                    <th>Type</th>
                    <th>Expiry Date</th>
                    <th>Days Left</th>
                    <th>Permit Health</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingDeadlines.map((application) => (
                    <tr key={application.id}>
                      <td>
                        <strong>{application.businessName}</strong>
                        <div className="table-subtext">
                          {application.queueNumber}
                        </div>
                      </td>
                      <td>{getApplicationTypeLabel(application)}</td>
                      <td>{formatDate(application.compliance.expiryDate)}</td>
                      <td>{getDaysLeftLabel(application.compliance.daysLeft)}</td>
                      <td>
                        <span
                          style={{
                            display: "inline-flex",
                            padding: "6px 10px",
                            borderRadius: "999px",
                            background: application.compliance.bg,
                            color: application.compliance.tone,
                            fontWeight: 700,
                            fontSize: "0.85rem",
                          }}
                        >
                          {application.compliance.label}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="section-card">
          <h3 className="section-title">Latest Status Snapshot</h3>

          {latestApplication ? (
            <div className="detail-stack">
              <div className="detail-item">
                <span>Business</span>
                <strong>{latestApplication.businessName}</strong>
              </div>
              <div className="detail-item">
                <span>Current Status</span>
                <StatusBadge status={latestApplication.status} />
              </div>
              <div className="detail-item">
                <span>Assigned Schedule</span>
                <strong>
                  {formatDate(
                    latestApplication.scheduleDate ||
                      latestApplication.schedule_date
                  )}{" "}
                  ·{" "}
                  {safeValue(
                    latestApplication.timeSlot || latestApplication.time_slot
                  )}
                </strong>
              </div>
              <div className="detail-item">
                <span>Permit Expiry</span>
                <strong>
                  {getComplianceInfo(latestApplication).expiryDate
                    ? formatDate(getComplianceInfo(latestApplication).expiryDate)
                    : "Not yet set"}
                </strong>
              </div>
              <div className="detail-item">
                <span>Permit Health</span>
                <strong>{getComplianceInfo(latestApplication).label}</strong>
              </div>
              <div className="detail-item">
                <span>Staff Remarks</span>
                <strong>
                  {safeValue(
                    latestApplication.statusRemarks ||
                      latestApplication.status_remarks
                  )}
                </strong>
              </div>
              <div className="detail-item">
                <span>Last Updated</span>
                <strong>
                  {formatDateTime(
                    latestApplication.updatedAt || latestApplication.updated_at
                  )}
                </strong>
              </div>
            </div>
          ) : (
            <EmptyState
              title="Nothing to show yet"
              description="Once you submit an application, your latest schedule and remarks will appear here."
            />
          )}
        </section>
      </div>

      <section className="section-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-title">Recent Applications</h3>
            <p className="section-description">
              These records update automatically after staff changes the status.
            </p>
          </div>
          <div className="action-row compact">
            <Link className="secondary-btn" to="/owner/reports">
              View All Records
            </Link>
            <Link className="primary-btn" to="/owner/new-application">
              New Application
            </Link>
          </div>
        </div>

        {ownerApplications.length === 0 ? (
          <EmptyState
            title="No applications yet"
            description="Create your first application to start testing the owner, staff, and admin workflow."
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Queue No.</th>
                  <th>Business</th>
                  <th>Type</th>
                  <th>Schedule</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ownerApplications.slice(0, 5).map((application) => (
                  <tr key={application.id}>
                    <td>{application.queueNumber}</td>
                    <td>
                      <strong>{application.businessName}</strong>
                      <div className="table-subtext">
                        {safeValue(
                          application.tradeName || application.trade_name
                        )}
                      </div>
                    </td>
                    <td>{getApplicationTypeLabel(application)}</td>
                    <td>
                      <div>
                        {formatDate(
                          application.scheduleDate || application.schedule_date
                        )}
                      </div>
                      <div className="table-subtext">
                        {safeValue(
                          application.timeSlot || application.time_slot
                        )}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={application.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section-card">
        <h3 className="section-title">Recent Activity</h3>
        {recentActivity.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="Timeline entries are created each time an application is submitted or updated."
          />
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
                <div>
                  <div>{entry.note}</div>
                  <div className="table-subtext">
                    {entry.actorName} · {formatDateTime(entry.timestamp)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}