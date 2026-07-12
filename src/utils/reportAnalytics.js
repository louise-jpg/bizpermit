import { getStatusCounts, getTypeCounts } from './appUtils';
import { getPermitHealthLabel } from './permitUtils';

function getReferenceDate(application = {}) {
  const value =
    application.dateOfApplication ||
    application.createdAt ||
    application.created_at ||
    application.updatedAt ||
    application.updated_at ||
    null;

  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfMonth(dateValue) {
  const date = new Date(dateValue);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatMonthLabel(dateValue) {
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    year: 'numeric',
  }).format(dateValue);
}

function getAnchorMonth(applications = []) {
  const datedApplications = applications
    .map((application) => getReferenceDate(application))
    .filter(Boolean)
    .sort((left, right) => right - left);

  return startOfMonth(datedApplications[0] || new Date());
}

function getRate(value, total) {
  if (!total) {
    return 0;
  }

  return Math.round((value / total) * 100);
}

function getMonthComparison(currentMonthEntry, previousMonthEntry) {
  if (!previousMonthEntry) {
    return {
      difference: currentMonthEntry?.value || 0,
      direction: 'steady',
      label: 'No earlier comparison month is available yet.',
    };
  }

  const difference = (currentMonthEntry?.value || 0) - (previousMonthEntry?.value || 0);

  if (difference > 0) {
    return {
      difference,
      direction: 'increase',
      label: `${currentMonthEntry.label} shows ${currentMonthEntry.value} application(s), up by ${difference} from ${previousMonthEntry.label}.`,
    };
  }

  if (difference < 0) {
    return {
      difference,
      direction: 'decrease',
      label: `${currentMonthEntry.label} shows ${currentMonthEntry.value} application(s), down by ${Math.abs(difference)} from ${previousMonthEntry.label}.`,
    };
  }

  return {
    difference,
    direction: 'steady',
    label: `${currentMonthEntry.label} shows ${currentMonthEntry.value} application(s), the same as ${previousMonthEntry.label}.`,
  };
}

export function getPermitHealthCounts(applications = []) {
  return applications.reduce(
    (counts, application) => {
      const label = getPermitHealthLabel(application);
      counts[label] = (counts[label] || 0) + 1;
      return counts;
    },
    {
      Active: 0,
      'Expiring Soon': 0,
      Expired: 0,
      'No Expiry Set': 0,
    }
  );
}

export function getMonthlyApplicationSeries(applications = [], months = 6) {
  const safeMonths = Math.max(Number(months) || 6, 1);
  const anchorMonth = getAnchorMonth(applications);
  const buckets = [];
  const bucketCounts = new Map();

  for (let offset = safeMonths - 1; offset >= 0; offset -= 1) {
    const bucketDate = new Date(anchorMonth);
    bucketDate.setMonth(anchorMonth.getMonth() - offset);
    bucketDate.setDate(1);
    bucketDate.setHours(0, 0, 0, 0);

    const bucketKey = `${bucketDate.getFullYear()}-${String(bucketDate.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      key: bucketKey,
      label: formatMonthLabel(bucketDate),
      value: 0,
    });
    bucketCounts.set(bucketKey, 0);
  }

  applications.forEach((application) => {
    const referenceDate = getReferenceDate(application);
    if (!referenceDate) {
      return;
    }

    const bucketKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}`;
    if (!bucketCounts.has(bucketKey)) {
      return;
    }

    bucketCounts.set(bucketKey, (bucketCounts.get(bucketKey) || 0) + 1);
  });

  return buckets.map((bucket) => ({
    ...bucket,
    value: bucketCounts.get(bucket.key) || 0,
  }));
}

export function getReportSummary(applications = []) {
  const statusCounts = getStatusCounts(applications);
  const typeCounts = getTypeCounts(applications);
  const permitHealthCounts = getPermitHealthCounts(applications);
  const monthlySeries = getMonthlyApplicationSeries(applications, 6);

  const totalApplications = applications.length;
  const approved = statusCounts.Approved || 0;
  const rejected = statusCounts.Rejected || 0;
  const forRevision = statusCounts['For Revision'] || 0;
  const unsuccessful = rejected + forRevision;
  const inProcess =
    (statusCounts.Pending || 0) +
    (statusCounts['Under Review'] || 0) +
    (statusCounts['For Revision'] || 0);
  const topApplicationType = typeCounts[0]
    ? { label: typeCounts[0][0], count: typeCounts[0][1] }
    : { label: 'No type data yet', count: 0 };
  const currentMonth = monthlySeries[monthlySeries.length - 1] || { label: 'Current Month', value: 0 };
  const previousMonth = monthlySeries[monthlySeries.length - 2] || null;
  const monthComparison = getMonthComparison(currentMonth, previousMonth);

  const successRate = getRate(approved, totalApplications);
  const unsuccessfulRate = getRate(unsuccessful, totalApplications);
  const processingRate = getRate(inProcess, totalApplications);

  const narrativeLead =
    totalApplications > 0
      ? `The system currently monitors ${totalApplications} application(s). ${approved} are approved, ${unsuccessful} are unsuccessful or need revision, and ${inProcess} stay in process.`
      : 'The system currently does not show application records yet, so the report focuses on zero values until submissions arrive.';

  const narrativeSupport =
    totalApplications > 0
      ? `${topApplicationType.label} leads the application mix with ${topApplicationType.count} record(s). ${permitHealthCounts.Active} permits stay active, ${permitHealthCounts['Expiring Soon']} are expiring soon, and ${permitHealthCounts.Expired} are expired.`
      : 'No dominant application type appears yet because the application list is still empty.';

  const narrativeTrend = monthComparison.label;

  const reportingLine =
    totalApplications > 0
      ? `For reporting to higher offices, the main figures are ${totalApplications} total application(s), ${approved} successful record(s), ${unsuccessful} unsuccessful or for-revision record(s), ${inProcess} in-process record(s), ${permitHealthCounts['Expiring Soon']} expiring-soon permit(s), and ${permitHealthCounts.Expired} expired permit(s).`
      : 'For reporting to higher offices, the main figures remain at zero while the system waits for submissions.';

  return {
    totalApplications,
    approved,
    rejected,
    forRevision,
    unsuccessful,
    inProcess,
    statusCounts,
    typeCounts,
    permitHealthCounts,
    monthlySeries,
    topApplicationType,
    currentMonth,
    previousMonth,
    monthComparison,
    successRate,
    unsuccessfulRate,
    processingRate,
    narrativeLead,
    narrativeSupport,
    narrativeTrend,
    reportingLine,
  };
}

export function buildExecutiveSummaryCsvRows(applications = []) {
  const summary = getReportSummary(applications);
  const rows = [
    {
      Section: 'Overview',
      Metric: 'Total Applications',
      Value: summary.totalApplications,
      Notes: 'Overall permit records that the system currently monitors.',
    },
    {
      Section: 'Overview',
      Metric: 'Approved / Successful',
      Value: summary.approved,
      Notes: 'Records that currently reach approved status.',
    },
    {
      Section: 'Overview',
      Metric: 'Unsuccessful or For Revision',
      Value: summary.unsuccessful,
      Notes: 'Rejected records plus records that still need owner revision.',
    },
    {
      Section: 'Overview',
      Metric: 'In Process',
      Value: summary.inProcess,
      Notes: 'Pending, under-review, and for-revision records that staff still monitors.',
    },
    {
      Section: 'Rates',
      Metric: 'Success Rate',
      Value: `${summary.successRate}%`,
      Notes: 'Approved records divided by total applications.',
    },
    {
      Section: 'Rates',
      Metric: 'Unsuccessful Rate',
      Value: `${summary.unsuccessfulRate}%`,
      Notes: 'Rejected plus for-revision records divided by total applications.',
    },
    {
      Section: 'Rates',
      Metric: 'Processing Rate',
      Value: `${summary.processingRate}%`,
      Notes: 'Records that still stay in queue for staff action.',
    },
    {
      Section: 'Application Mix',
      Metric: 'Leading Application Type',
      Value: `${summary.topApplicationType.label} (${summary.topApplicationType.count})`,
      Notes: 'The permit request type with the highest record count.',
    },
    {
      Section: 'Narrative',
      Metric: 'Descriptive Summary',
      Value: summary.narrativeLead,
      Notes: summary.narrativeSupport,
    },
    {
      Section: 'Narrative',
      Metric: 'Reporting Line',
      Value: summary.reportingLine,
      Notes: summary.narrativeTrend,
    },
  ];

  Object.entries(summary.permitHealthCounts).forEach(([metric, value]) => {
    rows.push({
      Section: 'Permit Health',
      Metric: metric,
      Value: value,
      Notes: 'Permit condition based on expiry tracking.',
    });
  });

  summary.typeCounts.forEach(([type, count]) => {
    rows.push({
      Section: 'Application Types',
      Metric: type,
      Value: count,
      Notes: 'Count by application type.',
    });
  });

  summary.monthlySeries.forEach((entry) => {
    rows.push({
      Section: 'Monthly Trend',
      Metric: entry.label,
      Value: entry.value,
      Notes: 'Applications received for the month bucket.',
    });
  });

  return rows;
}

export function buildStatusBreakdownCsvRows(applications = []) {
  const statusCounts = getStatusCounts(applications);

  return Object.entries(statusCounts).map(([status, count]) => ({
    Status: status,
    Count: count,
    Notes:
      status === 'Approved'
        ? 'Successful permit records.'
        : status === 'Rejected'
        ? 'Records that do not pass evaluation.'
        : status === 'For Revision'
        ? 'Records that still need owner compliance update.'
        : 'Records that staff currently processes.',
  }));
}

export function buildTypeBreakdownCsvRows(applications = []) {
  const typeCounts = getTypeCounts(applications);

  if (!typeCounts.length) {
    return [
      {
        'Application Type': 'No application type yet',
        Count: 0,
        Notes: 'The system does not show submitted applications yet.',
      },
    ];
  }

  return typeCounts.map(([type, count]) => ({
    'Application Type': type,
    Count: count,
    Notes: 'Count by permit application type.',
  }));
}

export function buildMonthlyTrendCsvRows(applications = [], months = 6) {
  return getMonthlyApplicationSeries(applications, months).map((entry) => ({
    Month: entry.label,
    Applications: entry.value,
    Notes: 'Application count for the month bucket.',
  }));
}
