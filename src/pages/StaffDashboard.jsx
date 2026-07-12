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
  getAutomaticStaffFocus,
  getRecentActivity,
  getStatusCounts,
  safeValue,
} from "../utils/appUtils";
import AnalyticsSection from "../components/AnalyticsSection";
import DownloadCenterNotice from "../components/DownloadCenterNotice";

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

function getPriorityScore(application) {
  const compliance = getComplianceInfo(application);

  if (compliance.label === "Expired") return 100;
  if (application.status === "For Revision") return 95;
  if (compliance.label === "Expiring Soon") return 90;
  if (application.status === "Pending") return 80;
  if (application.status === "Under Review") return 70;
  if (compliance.label === "No Expiry Set" && application.status === "Approved")
    return 65;
  if (application.status === "Rejected") return 30;
  if (application.status === "Approved") return 20;

  return 10;
}

function getPriorityLabel(application) {
  const compliance = getComplianceInfo(application);

  if (compliance.label === "Expired") return "Urgent Renewal";
  if (application.status === "For Revision") return "Waiting for Owner Update";
  if (compliance.label === "Expiring Soon") return "Renewal Due Soon";
  if (application.status === "Pending") return "New Submission";
  if (application.status === "Under Review") return "Ongoing Review";
  if (compliance.label === "No Expiry Set" && application.status === "Approved") {
    return "Set Expiry Date";
  }
  if (application.status === "Approved") return "Completed";
  if (application.status === "Rejected") return "Closed Record";

  return "Normal";
}

function getPriorityQueue(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
      priorityScore: getPriorityScore(application),
      priorityLabel: getPriorityLabel(application),
    }))
    .sort((left, right) => {
      if (right.priorityScore !== left.priorityScore) {
        return right.priorityScore - left.priorityScore;
      }

      return (
        new Date(
          right.updatedAt ||
            right.updated_at ||
            right.createdAt ||
            right.created_at ||
            0
        ) -
        new Date(
          left.updatedAt ||
            left.updated_at ||
            left.createdAt ||
            left.created_at ||
            0
        )
      );
    })
    .slice(0, 8);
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
    .slice(0, 6);
}

function getDaysLeftLabel(daysLeft) {
  if (daysLeft === null) {
    return "Not set";
  }

  if (daysLeft < 0) {
    return `${Math.abs(daysLeft)} day(s) overdue`;
  }

  if (daysLeft === 0) {
    return "Due today";
  }

  return `${daysLeft} day(s) left`;
}

export default function StaffDashboard() {
  const { applications, staffActionReminder } = useAppContext();
  const statusCounts = getStatusCounts(applications);
  const recentActivity = getRecentActivity(applications, 6);
  const complianceSummary = buildComplianceSummary(applications);
  const priorityQueue = getPriorityQueue(applications);
  const upcomingDeadlines = getUpcomingDeadlines(applications);
  const immediateFocus = getAutomaticStaffFocus(applications);

  const activeQueue =
    statusCounts.Pending +
    statusCounts["Under Review"] +
    statusCounts["For Revision"];

  const lastApprovedRecord = applications.find(
    (application) => application.status === "Approved"
  );

  return (
    <DashboardLayout
      role="staff"
      title="Staff Dashboard"
      subtitle="Review the queue, monitor renewal deadlines, and manage permit processing for all business owners."
    >
      <div className="grid-4">
        <StatCard
          label="Pending"
          value={statusCounts.Pending}
          caption="Awaiting initial review"
        />
        <StatCard
          label="Under Review"
          value={statusCounts["Under Review"]}
          caption="Currently assessed by staff"
        />
        <StatCard
          label="Expiring Soon"
          value={complianceSummary.expiringSoon}
          caption="Permits due within 30 days"
        />
        <StatCard
          label="Expired"
          value={complianceSummary.expired}
          caption="Records requiring urgent renewal attention"
        />
      </div>



      <AnalyticsSection
        applications={applications}
        title="Staff Analytics"
        subtitle="The bar graphs help staff monitor queue volume, application trends, permit health, and approval performance in one view."
      />

      <DownloadCenterNotice
        to="/staff/downloads"
        title="Staff Download Menu"
        description="The CSV files now stay in a separate Downloads menu so staff can export summary, status, type, trend, successful, unsuccessful, and detailed reports from one dedicated place."
      />

      <div className="split-layout">
        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Priority Processing Queue</h3>
              <p className="section-description">
                The most urgent applications and renewals are shown first so staff can act faster.
              </p>
            </div>
            <Link className="primary-btn" to="/staff/applications">
              Open Processing Board
            </Link>
          </div>

          {priorityQueue.length === 0 ? (
            <EmptyState
              title="No applications yet"
              description="Owner submissions will appear here once the application form is connected and used."
            />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Queue No.</th>
                    <th>Business</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Expiry</th>
                    <th>Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {priorityQueue.map((application) => (
                    <tr key={application.id}>
                      <td>{application.queueNumber}</td>
                      <td>
                        <strong>{application.businessName}</strong>
                        <div className="table-subtext">
                          {safeValue(application.tradeName || application.trade_name)}
                        </div>
                      </td>
                      <td>
                        {safeValue(application.ownerName || application.owner_name)}
                      </td>
                      <td>
                        <StatusBadge status={application.status} />
                      </td>
                      <td>
                        <div>
                          {application.compliance.expiryDate
                            ? formatDate(application.compliance.expiryDate)
                            : "Not set"}
                        </div>
                        <div className="table-subtext">
                          {getDaysLeftLabel(application.compliance.daysLeft)}
                        </div>
                      </td>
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
                          {application.priorityLabel}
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
          <h3 className="section-title">Processing Notes</h3>
          <div className="detail-stack">
            <div className="detail-item">
              <span>Next Review Focus</span>
              <strong>{immediateFocus}</strong>
            </div>
            <div className="detail-item">
              <span>Total Active Queue</span>
              <strong>{activeQueue}</strong>
            </div>
            <div className="detail-item">
              <span>Expiring Soon</span>
              <strong>{complianceSummary.expiringSoon}</strong>
            </div>
            <div className="detail-item">
              <span>Expired Records</span>
              <strong>{complianceSummary.expired}</strong>
            </div>
            <div className="detail-item">
              <span>Approved Without Expiry Set</span>
              <strong>{complianceSummary.noExpirySet}</strong>
            </div>
            <div className="detail-item">
              <span>Last Approved Record</span>
              <strong>{lastApprovedRecord?.queueNumber || "None yet"}</strong>
            </div>
          </div>
        </section>
      </div>

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">Upcoming Permit Deadlines</h3>

          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No deadlines tracked yet"
              description="Approved permits with expiry dates will appear here."
            />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Business</th>
                    <th>Owner</th>
                    <th>Type</th>
                    <th>Expiry Date</th>
                    <th>Health</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingDeadlines.map((application) => (
                    <tr key={application.id}>
                      <td>
                        <strong>{application.businessName}</strong>
                        <div className="table-subtext">{application.queueNumber}</div>
                      </td>
                      <td>
                        {safeValue(application.ownerName || application.owner_name)}
                      </td>
                      <td>{getApplicationTypeLabel(application)}</td>
                      <td>
                        <div>{formatDate(application.compliance.expiryDate)}</div>
                        <div className="table-subtext">
                          {getDaysLeftLabel(application.compliance.daysLeft)}
                        </div>
                      </td>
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
              Staff action reminder
            </div>
            <strong>{staffActionReminder}</strong>
          </div>
        </section>
      </div>

      <section className="section-card">
        <h3 className="section-title">Recent Processing Activity</h3>
        {recentActivity.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="Timeline entries will show every submission and status update in one place."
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