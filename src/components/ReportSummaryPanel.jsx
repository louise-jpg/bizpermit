import { getReportSummary } from '../utils/reportAnalytics';

export default function ReportSummaryPanel({
  applications = [],
  audience = 'staff',
}) {
  const summary = getReportSummary(applications);

  const audienceLabel =
    audience === 'admin'
      ? 'This descriptive summary supports management review and executive reporting.'
      : 'This descriptive summary supports staff encoding and reporting to higher offices.';

  return (
    <section className="section-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-title">Descriptive Report Summary</h3>
          <p className="section-description">{audienceLabel}</p>
        </div>
      </div>

      <div className="report-summary-grid">
        <article className="analytics-insight-card">
          <h4 className="section-title small">Narrative Summary</h4>
          <p className="summary-paragraph">{summary.narrativeLead}</p>
          <p className="summary-paragraph">{summary.narrativeSupport}</p>
          <p className="summary-paragraph">{summary.narrativeTrend}</p>
          <p className="summary-paragraph">{summary.reportingLine}</p>
        </article>

        <article className="analytics-insight-card">
          <h4 className="section-title small">Key Reporting Figures</h4>
          <div className="summary-pill-grid">
            <div className="summary-pill">
              <span>Total Applications</span>
              <strong>{summary.totalApplications}</strong>
            </div>
            <div className="summary-pill">
              <span>Successful</span>
              <strong>{summary.approved}</strong>
            </div>
            <div className="summary-pill">
              <span>Unsuccessful / Revision</span>
              <strong>{summary.unsuccessful}</strong>
            </div>
            <div className="summary-pill">
              <span>In Process</span>
              <strong>{summary.inProcess}</strong>
            </div>
            <div className="summary-pill">
              <span>Success Rate</span>
              <strong>{summary.successRate}%</strong>
            </div>
            <div className="summary-pill">
              <span>Top Application Type</span>
              <strong>{summary.topApplicationType.label}</strong>
            </div>
            <div className="summary-pill">
              <span>Expiring Soon</span>
              <strong>{summary.permitHealthCounts['Expiring Soon']}</strong>
            </div>
            <div className="summary-pill">
              <span>Expired</span>
              <strong>{summary.permitHealthCounts.Expired}</strong>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
