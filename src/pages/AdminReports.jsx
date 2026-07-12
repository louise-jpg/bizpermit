import DashboardLayout from "../layouts/DashboardLayout";
import EmptyState from "../components/EmptyState";
import StatCard from "../components/StatCard";
import { useAppContext } from "../context/AppContext";
import {
  formatDate,
  formatDateTime,
  getRecentActivity,
  getStatusCounts,
  getTypeCounts,
  safeValue,
} from "../utils/appUtils";
import AnalyticsSection from "../components/AnalyticsSection";
import DownloadCenterNotice from "../components/DownloadCenterNotice";
import ReportSummaryPanel from "../components/ReportSummaryPanel";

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
    .slice(0, 8);
}

function getAttentionNeeded(applications) {
  return [...applications]
    .map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }))
    .filter(
      (application) =>
        application.status === "For Revision" ||
        application.status === "Rejected" ||
        application.compliance.label === "Expiring Soon" ||
        application.compliance.label === "Expired" ||
        (application.status === "Approved" &&
          application.compliance.label === "No Expiry Set")
    )
    .slice(0, 8);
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

export default function AdminReports() {
  const { applications, dataMode, users } = useAppContext();
  const statusCounts = getStatusCounts(applications);
  const typeCounts = getTypeCounts(applications);
  const recentActivity = getRecentActivity(applications, 10);
  const complianceSummary = buildComplianceSummary(applications);
  const upcomingDeadlines = getUpcomingDeadlines(applications);
  const attentionNeeded = getAttentionNeeded(applications);

  const trackedPermitTotal =
    complianceSummary.active +
    complianceSummary.expiringSoon +
    complianceSummary.expired;

  const complianceRate =
    trackedPermitTotal > 0
      ? Math.round((complianceSummary.active / trackedPermitTotal) * 100)
      : 0;

  const dueWithin7Days = upcomingDeadlines.filter(
    (application) =>
      application.compliance.daysLeft !== null &&
      application.compliance.daysLeft >= 0 &&
      application.compliance.daysLeft <= 7
  ).length;

  const dueWithin30Days = upcomingDeadlines.filter(
    (application) =>
      application.compliance.daysLeft !== null &&
      application.compliance.daysLeft >= 0 &&
      application.compliance.daysLeft <= 30
  ).length;

  return (
    <DashboardLayout
      role="admin"
      title="Admin Reports"
      subtitle="System-wide summaries, compliance monitoring, and management insights."
    >
      <section className="section-card" style={{ marginBottom: "20px" }}>
        <div className="section-header-row">
          <div>
            <h3 className="section-title">Administrative Compliance Report</h3>
            <p className="section-description">
              High-level reporting view for permit health, deadlines, and system operations.
            </p>
          </div>
        </div>

        <div
          style={{
            marginTop: "12px",
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              padding: "8px 12px",
              borderRadius: "999px",
              background: "#eff6ff",
              color: "#1d4ed8",
              fontWeight: 700,
              fontSize: "0.9rem",
            }}
          >
            Data Source: {dataMode === "api" ? "Shared Server" : "Local Device"}
          </span>
          <span
            style={{
              padding: "8px 12px",
              borderRadius: "999px",
              background: "#f8fafc",
              color: "#334155",
              fontWeight: 700,
              fontSize: "0.9rem",
            }}
          >
            Total Records: {applications.length}
          </span>
          <span
            style={{
              padding: "8px 12px",
              borderRadius: "999px",
              background: "#f0fdf4",
              color: "#166534",
              fontWeight: 700,
              fontSize: "0.9rem",
            }}
          >
            Compliance Rate: {complianceRate}%
          </span>
          <span
            style={{
              padding: "8px 12px",
              borderRadius: "999px",
              background: "#f8fafc",
              color: "#334155",
              fontWeight: 700,
              fontSize: "0.9rem",
            }}
          >
            Users: {users.length}
          </span>
        </div>
      </section>

      <div className="grid-4">
        <StatCard label="Active Permits" value={complianceSummary.active} />
        <StatCard label="Expiring Soon" value={complianceSummary.expiringSoon} />
        <StatCard label="Expired" value={complianceSummary.expired} />
        <StatCard label="No Expiry Set" value={complianceSummary.noExpirySet} />
      </div>

      <div className="grid-4" style={{ marginTop: "20px" }}>
        <StatCard label="Pending" value={statusCounts.Pending} />
        <StatCard label="Under Review" value={statusCounts["Under Review"]} />
        <StatCard label="For Revision" value={statusCounts["For Revision"]} />
        <StatCard label="Rejected" value={statusCounts.Rejected} />
      </div>

      <DownloadCenterNotice
        to="/admin/downloads"
        title="Need CSV Files?"
        description="Open the separate Downloads menu to export the executive summary, status, type, monthly trend, successful, unsuccessful, and detailed application CSV files."
      />

      <ReportSummaryPanel applications={applications} audience="admin" />

      <AnalyticsSection
        applications={applications}
        title="Admin Report Analytics"
        subtitle="The graphs support administrative reporting for queue health, permit status, and business permit trends."
      />

      <div className="grid-4" style={{ marginTop: "20px" }}>
        <StatCard label="Due in 7 Days" value={dueWithin7Days} />
        <StatCard label="Due in 30 Days" value={dueWithin30Days} />
        <StatCard label="Approved" value={statusCounts.Approved} />
        <StatCard label="Tracked Permits" value={trackedPermitTotal} />
      </div>

      <div className="split-layout">
        <section className="section-card">
          <h3 className="section-title">Status Distribution</h3>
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
          <h3 className="section-title">Application Types</h3>
          {typeCounts.length === 0 ? (
            <EmptyState
              title="No records yet"
              description="Application types will appear here once records are added."
            />
          ) : (
            <div className="metric-list">
              {typeCounts.map(([type, count]) => (
                <div key={type} className="metric-row">
                  <span>{type}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          )}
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
                    <th>Status</th>
                    <th>Expiry Date</th>
                    <th>Days Left</th>
                    <th>Health</th>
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
                      <td>{safeValue(application.ownerName || application.owner_name)}</td>
                      <td>{application.status}</td>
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
          <h3 className="section-title">Attention Needed</h3>
          {attentionNeeded.length === 0 ? (
            <EmptyState
              title="Nothing urgent right now"
              description="Records needing revision, renewal, or urgent follow-up will appear here."
            />
          ) : (
            <div className="metric-list">
              {attentionNeeded.map((application) => (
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
                      {application.queueNumber} · {application.status}
                    </div>
                    <div className="table-subtext">
                      {safeValue(application.ownerName || application.owner_name)}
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
      </div>

      <section className="section-card">
        <h3 className="section-title">Audit-Friendly Activity Feed</h3>
        {recentActivity.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="The system feed becomes useful once the owner and staff roles start interacting."
          />
        ) : (
          <div className="activity-list">
            {recentActivity.map((entry) => (
              <div key={entry.id} className="activity-item">
                <div>
                  <strong>{entry.status}</strong>
                  <div className="table-subtext">{entry.queueNumber}</div>
                </div>
                <div>
                  <div>{entry.note}</div>
                  <div className="table-subtext">
                    {entry.businessName} · {entry.actorName} ·{" "}
                    {formatDateTime(entry.timestamp)}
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