import { getStatusCounts, getTypeCounts } from '../utils/appUtils';
import {
  getMonthlyApplicationSeries,
  getPermitHealthCounts,
  getReportSummary,
} from '../utils/reportAnalytics';

function normalizeEntries(entries = []) {
  if (!entries.length) {
    return [{ label: 'No records', value: 0 }];
  }

  return entries;
}

function VerticalBarChart({ title, subtitle, entries = [] }) {
  const normalizedEntries = normalizeEntries(entries);
  const maxValue = Math.max(...normalizedEntries.map((item) => item.value), 1);

  return (
    <article className="analytics-chart-card">
      <div className="analytics-card-header">
        <h4 className="section-title small">{title}</h4>
        <p className="section-description">{subtitle}</p>
      </div>

      <div className="analytics-column-grid">
        {normalizedEntries.map((entry) => {
          const height = entry.value > 0 ? Math.max((entry.value / maxValue) * 100, 18) : 10;

          return (
            <div className="analytics-column-item" key={`${title}-${entry.label}`}>
              <strong className="analytics-column-value">{entry.value}</strong>
              <div className="analytics-column-track">
                <div className="analytics-column-bar" style={{ height: `${height}%` }} />
              </div>
              <span className="analytics-column-label">{entry.label}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function HorizontalBarChart({ title, subtitle, entries = [] }) {
  const normalizedEntries = normalizeEntries(entries);
  const maxValue = Math.max(...normalizedEntries.map((item) => item.value), 1);

  return (
    <article className="analytics-chart-card">
      <div className="analytics-card-header">
        <h4 className="section-title small">{title}</h4>
        <p className="section-description">{subtitle}</p>
      </div>

      <div className="analytics-row-grid">
        {normalizedEntries.map((entry) => {
          const width = entry.value > 0 ? Math.max((entry.value / maxValue) * 100, 12) : 0;

          return (
            <div className="analytics-row-item" key={`${title}-${entry.label}`}>
              <div className="analytics-row-top">
                <span>{entry.label}</span>
                <strong>{entry.value}</strong>
              </div>
              <div className="analytics-row-track">
                <div className="analytics-row-bar" style={{ width: `${width}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function KpiCard({ label, value, note }) {
  return (
    <article className="analytics-kpi-card">
      <span className="analytics-kpi-label">{label}</span>
      <strong className="analytics-kpi-value">{value}</strong>
      <p className="analytics-kpi-note">{note}</p>
    </article>
  );
}

export default function AnalyticsSection({
  applications = [],
  title = 'System Analytics',
  subtitle = 'The system shows a quick graph view of the current permit activity.',
}) {
  const statusCounts = getStatusCounts(applications);
  const permitHealthCounts = getPermitHealthCounts(applications);
  const typeCounts = getTypeCounts(applications);
  const monthlySeries = getMonthlyApplicationSeries(applications, 6);
  const summary = getReportSummary(applications);

  const statusEntries = Object.entries(statusCounts).map(([label, value]) => ({
    label,
    value,
  }));
  const permitHealthEntries = Object.entries(permitHealthCounts).map(([label, value]) => ({
    label,
    value,
  }));
  const typeEntries = typeCounts.map(([label, value]) => ({ label, value }));
  const inProcessNote =
    summary.inProcess > 0
      ? `${summary.inProcess} record(s) still need staff action.`
      : 'The queue currently stays clear.';

  return (
    <section className="section-card analytics-panel">
      <div className="section-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="section-description">{subtitle}</p>
        </div>
      </div>

      <div className="analytics-summary-strip">
        <KpiCard
          label="Total Applications"
          value={summary.totalApplications}
          note="All permit records currently tracked by the system."
        />
        <KpiCard
          label="Successful / Approved"
          value={`${summary.approved} (${summary.successRate}%)`}
          note="Approved permits compared with the full application count."
        />
        <KpiCard
          label="Unsuccessful / Revision"
          value={`${summary.unsuccessful} (${summary.unsuccessfulRate}%)`}
          note="Rejected records plus records that still need compliance updates."
        />
        <KpiCard
          label="In Process"
          value={summary.inProcess}
          note={inProcessNote}
        />
      </div>

      <div className="analytics-visual-grid">
        <VerticalBarChart
          title="Application Status"
          subtitle="This bar graph shows where each permit record currently stands in the queue."
          entries={statusEntries}
        />
        <VerticalBarChart
          title="Monthly Application Trend"
          subtitle={summary.narrativeTrend}
          entries={monthlySeries.map((entry) => ({ label: entry.label, value: entry.value }))}
        />
        <HorizontalBarChart
          title="Application Type Mix"
          subtitle={`Top type: ${summary.topApplicationType.label} (${summary.topApplicationType.count}).`}
          entries={typeEntries}
        />
        <HorizontalBarChart
          title="Permit Health"
          subtitle="This bar graph shows active, expiring, expired, and missing-expiry permits."
          entries={permitHealthEntries}
        />
      </div>

      <div className="analytics-insight-grid">
        <article className="analytics-insight-card">
          <h4 className="section-title small">Management Summary</h4>
          <p className="summary-paragraph">{summary.narrativeLead}</p>
          <p className="summary-paragraph">{summary.narrativeSupport}</p>
          <p className="summary-paragraph">{summary.reportingLine}</p>
        </article>

        <article className="analytics-insight-card">
          <h4 className="section-title small">Quick Reporting Numbers</h4>
          <div className="insight-list">
            <div className="insight-row">
              <span>Active Permits</span>
              <strong>{summary.permitHealthCounts.Active}</strong>
            </div>
            <div className="insight-row">
              <span>Expiring Soon</span>
              <strong>{summary.permitHealthCounts['Expiring Soon']}</strong>
            </div>
            <div className="insight-row">
              <span>Expired</span>
              <strong>{summary.permitHealthCounts.Expired}</strong>
            </div>
            <div className="insight-row">
              <span>No Expiry Set</span>
              <strong>{summary.permitHealthCounts['No Expiry Set']}</strong>
            </div>
            <div className="insight-row">
              <span>Current Month</span>
              <strong>{summary.currentMonth.value}</strong>
            </div>
            <div className="insight-row">
              <span>Previous Month</span>
              <strong>{summary.previousMonth?.value ?? 0}</strong>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
