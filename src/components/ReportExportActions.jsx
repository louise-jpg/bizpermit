import { buildApplicationCsvRows, downloadCsv } from '../utils/permitUtils';
import {
  buildExecutiveSummaryCsvRows,
  buildMonthlyTrendCsvRows,
  buildStatusBreakdownCsvRows,
  buildTypeBreakdownCsvRows,
} from '../utils/reportAnalytics';

function filterApplications(applications = [], filterKey = 'all') {
  if (filterKey === 'approved') {
    return applications.filter((application) => application.status === 'Approved');
  }

  if (filterKey === 'unsuccessful') {
    return applications.filter(
      (application) =>
        application.status === 'Rejected' || application.status === 'For Revision'
    );
  }

  return applications;
}

export default function ReportExportActions({
  applications = [],
  content = {},
  scopeLabel = 'staff',
  title = 'Downloadable CSV Reports',
  description =
    'These CSV files open in Excel or Google Sheets so staff and admin can monitor totals, print summaries, and report figures to higher offices.',
}) {
  const exportOptions = [
    {
      key: 'summary',
      title: 'Management Summary CSV',
      description:
        'Includes total applications, successful and unsuccessful records, rates, permit health, application mix, monthly trend, and narrative report lines.',
      fileLabel: 'management-summary',
      rows: buildExecutiveSummaryCsvRows(applications),
      buttonLabel: 'Download Summary CSV',
    },
    {
      key: 'status',
      title: 'Status Breakdown CSV',
      description:
        'Shows pending, under review, for revision, approved, and rejected counts for operational monitoring.',
      fileLabel: 'status-breakdown',
      rows: buildStatusBreakdownCsvRows(applications),
      buttonLabel: 'Download Status CSV',
    },
    {
      key: 'types',
      title: 'Application Type CSV',
      description:
        'Shows how many new, renewal, transfer, or additional applications the system currently monitors.',
      fileLabel: 'application-types',
      rows: buildTypeBreakdownCsvRows(applications),
      buttonLabel: 'Download Type CSV',
    },
    {
      key: 'trend',
      title: 'Monthly Trend CSV',
      description:
        'Shows the month-by-month application trend so staff and admin can report whether submissions increase or decrease.',
      fileLabel: 'monthly-trend',
      rows: buildMonthlyTrendCsvRows(applications),
      buttonLabel: 'Download Trend CSV',
    },
    {
      key: 'all',
      title: 'Complete Applications CSV',
      description:
        'Shows the full application list with queue number, status, uploaded requirement count, and provisional assessment.',
      fileLabel: 'all-applications',
      rows: buildApplicationCsvRows(filterApplications(applications, 'all'), content),
      buttonLabel: 'Download Full Applications CSV',
    },
    {
      key: 'approved',
      title: 'Successful Applications CSV',
      description:
        'Shows records that currently hold approved status so staff can report successful permits quickly.',
      fileLabel: 'approved-applications',
      rows: buildApplicationCsvRows(filterApplications(applications, 'approved'), content),
      buttonLabel: 'Download Successful CSV',
    },
    {
      key: 'unsuccessful',
      title: 'Unsuccessful Applications CSV',
      description:
        'Shows rejected and for-revision records so staff can monitor records that need follow-up or explanation.',
      fileLabel: 'unsuccessful-applications',
      rows: buildApplicationCsvRows(filterApplications(applications, 'unsuccessful'), content),
      buttonLabel: 'Download Unsuccessful CSV',
    },
  ];

  return (
    <section className="section-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="section-description">{description}</p>
        </div>
      </div>

      <div className="report-export-grid">
        {exportOptions.map((option) => (
          <article className="report-export-card" key={`${scopeLabel}-${option.key}`}>
            <h4 className="section-title small">{option.title}</h4>
            <p className="section-description">{option.description}</p>
            <div className="action-row compact">
              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  downloadCsv(`bizpermit-${scopeLabel}-${option.fileLabel}.csv`, option.rows)
                }
              >
                {option.buttonLabel}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
