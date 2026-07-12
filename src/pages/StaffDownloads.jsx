import DashboardLayout from "../layouts/DashboardLayout";
import StatCard from "../components/StatCard";
import ReportExportActions from "../components/ReportExportActions";
import { useAppContext } from "../context/AppContext";
import { getReportSummary } from "../utils/reportAnalytics";

export default function StaffDownloads() {
  const { applications, content } = useAppContext();
  const summary = getReportSummary(applications);

  return (
    <DashboardLayout
      role="staff"
      title="Staff Downloads"
      subtitle="Download all CSV report files from one dedicated menu for encoding, monitoring, and submission to higher offices."
    >
      <div className="grid-4">
        <StatCard label="Total Applications" value={summary.totalApplications} caption="All records included in the CSV files" />
        <StatCard label="Approved" value={summary.approved} caption="Successful permit records" />
        <StatCard label="Needs Follow-Up" value={summary.unsuccessful} caption="Rejected and for-revision records" />
        <StatCard label="In Process" value={summary.inProcess} caption="Pending and under-review records" />
      </div>

      <section className="section-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-title">How Staff Uses These Files</h3>
            <p className="section-description">
              The Reports menu now focuses on graphs and descriptive analytics, while this Downloads menu stores the CSV files in one easy place.
            </p>
          </div>
        </div>

        <div className="detail-stack">
          <div className="detail-item">
            <span>Executive Summary CSV</span>
            <strong>Use this file when staff needs the overall totals, rates, permit health, application mix, and reporting lines.</strong>
          </div>
          <div className="detail-item">
            <span>Status, Type, and Trend CSV</span>
            <strong>Use these files when staff encodes summary figures and monthly movement for higher offices.</strong>
          </div>
          <div className="detail-item">
            <span>Detailed, Successful, and Unsuccessful CSV</span>
            <strong>Use these files when staff needs the individual application records behind the summary counts.</strong>
          </div>
        </div>
      </section>

      <ReportExportActions
        applications={applications}
        content={content}
        scopeLabel="staff"
        title="Staff CSV Download Center"
        description="These CSV files are grouped in one page so staff can quickly download the correct report without opening the analytics pages."
      />
    </DashboardLayout>
  );
}
