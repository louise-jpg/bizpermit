import DashboardLayout from "../layouts/DashboardLayout";
import StatCard from "../components/StatCard";
import ReportExportActions from "../components/ReportExportActions";
import { useAppContext } from "../context/AppContext";
import { getReportSummary } from "../utils/reportAnalytics";

export default function AdminDownloads() {
  const { applications, content, users } = useAppContext();
  const summary = getReportSummary(applications);

  return (
    <DashboardLayout
      role="admin"
      title="Admin Downloads"
      subtitle="Download all management-ready CSV files from one dedicated menu for monitoring, compliance, and reporting."
    >
      <div className="grid-4">
        <StatCard label="Total Applications" value={summary.totalApplications} caption="All records included in the exports" />
        <StatCard label="Success Rate" value={`${summary.successRate}%`} caption="Current approval rate" />
        <StatCard label="Needs Follow-Up" value={summary.unsuccessful} caption="Rejected and for-revision cases" />
        <StatCard label="Tracked Users" value={users.length} caption="Accounts currently shown in the system" />
      </div>

      <section className="section-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-title">How Admin Uses These Files</h3>
            <p className="section-description">
              The Reports menu now focuses on graphs and descriptive analytics, while this Downloads menu stores the CSV files in one management-ready place.
            </p>
          </div>
        </div>

        <div className="detail-stack">
          <div className="detail-item">
            <span>Executive Summary CSV</span>
            <strong>Use this file for higher-office reporting because it combines totals, rates, permit health, application mix, and narrative summary lines.</strong>
          </div>
          <div className="detail-item">
            <span>Status, Type, and Trend CSV</span>
            <strong>Use these files for compliance, movement analysis, and application monitoring by category or month.</strong>
          </div>
          <div className="detail-item">
            <span>Detailed, Successful, and Unsuccessful CSV</span>
            <strong>Use these files when management needs to review the exact records behind the summary numbers.</strong>
          </div>
        </div>
      </section>

      <ReportExportActions
        applications={applications}
        content={content}
        scopeLabel="admin"
        title="Admin CSV Download Center"
        description="These CSV files are grouped in one page so admin can download the needed report without mixing exports into the analytics pages."
      />
    </DashboardLayout>
  );
}
