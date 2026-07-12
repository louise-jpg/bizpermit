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
    };
  }

  if (daysLeft < 0) {
    return {
      expiryDate,
      daysLeft,
      label: "Expired",
    };
  }

  if (daysLeft <= 30) {
    return {
      expiryDate,
      daysLeft,
      label: "Expiring Soon",
    };
  }

  return {
    expiryDate,
    daysLeft,
    label: "Active",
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

export default function StaffReports() {
  const { applications } = useAppContext();
  const statusCounts = getStatusCounts(applications);
  const typeCounts = getTypeCounts(applications);
  const recentActivity = getRecentActivity(applications, 10);
  const complianceSummary = buildComplianceSummary(applications);
  const upcomingDeadlines = getUpcomingDeadlines(applications);

  return (
    <DashboardLayout
      role="staff"
      title="Staff Reports"
      subtitle="Operational summaries for application processing, permit monitoring, and staff follow-up."
    >
      <div className="grid-4">
        <StatCard label="Pending" value={statusCounts.Pending} />
        <StatCard label="Under Review" value={statusCounts["Under Review"]} />
        <StatCard label="Expiring Soon" value={complianceSummary.expiringSoon} />
        <StatCard label="Expired" value={complianceSummary.expired} />
      </div>

      <div className="grid-4" style={{ marginTop: "20px" }}>
        <StatCard label="Approved" value={statusCounts.Approved} />
        <StatCard label="For Revision" value={statusCounts["For Revision"]} />
        <StatCard label="Rejected" value={statusCounts.Rejected} />
        <StatCard label="No Expiry Set" value={complianceSummary.noExpirySet} />
      </div>

      <DownloadCenterNotice
        to="/staff/downloads"
        title="Need CSV Files?"
        description="Open the separate Downloads menu to export the summary, status, type, trend, successful, unsuccessful, and detailed application CSV files."
      />

      <ReportSummaryPanel applications={applications} audience="staff" />

      <AnalyticsSection
        applications={applications}
        title="Staff Report Analytics"
        subtitle="The graphs support staff reporting for successful, unsuccessful, and in-process applications."
      />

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
          <h3 className="section-title">Permit Health Summary</h3>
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
        </section>

        <section className="section-card">
          <h3 className="section-title">Upcoming Permit Deadlines</h3>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No deadlines tracked yet"
              description="Approved permits with expiry dates will appear here."
            />
          ) : (
            <div className="metric-list">
              {upcomingDeadlines.map((application) => (
                <div key={application.id} className="metric-row">
                  <span>
                    {application.businessName}
                    <div className="table-subtext">{application.queueNumber}</div>
                  </span>
                  <strong>{formatDate(application.compliance.expiryDate)}</strong>
                </div>
              ))}
            </div>
          )}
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