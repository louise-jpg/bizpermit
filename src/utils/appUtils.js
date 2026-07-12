import { APPLICATION_STATUSES } from '../../shared/applicationModel.js';

export const ROLE_HOME = {
  owner: '/owner',
  staff: '/staff',
  admin: '/admin',
};

export function formatDate(value, withWeekday = false) {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withWeekday ? { weekday: 'short' } : {}),
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function getApplicationTypeLabel(application) {
  return application?.applicationTypes?.length
    ? application.applicationTypes.join(', ')
    : 'Unspecified';
}

export function getStatusCounts(applications = []) {
  const initial = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, 0])
  );

  return applications.reduce((counts, application) => {
    counts[application.status] = (counts[application.status] || 0) + 1;
    return counts;
  }, initial);
}

export function getTypeCounts(applications = []) {
  const counts = {};

  applications.forEach((application) => {
    const types = application.applicationTypes?.length
      ? application.applicationTypes
      : ['Unspecified'];

    types.forEach((type) => {
      counts[type] = (counts[type] || 0) + 1;
    });
  });

  return Object.entries(counts).sort((left, right) => right[1] - left[1]);
}

export function getRecentActivity(applications = [], limit = 8) {
  return applications
    .flatMap((application) =>
      (application.timeline || []).map((entry) => ({
        ...entry,
        applicationId: application.id,
        queueNumber: application.queueNumber,
        businessName: application.businessName,
      }))
    )
    .sort((left, right) => new Date(right.timestamp) - new Date(left.timestamp))
    .slice(0, limit);
}

export function getOwnerApplications(applications = [], currentUser) {
  if (!currentUser) return [];

  return applications.filter(
    (application) =>
      application.ownerId === currentUser.id ||
      application.ownerEmail === currentUser.email
  );
}

export function filterApplications(applications = [], query = '') {
  const trimmedQuery = query.trim().toLowerCase();
  if (!trimmedQuery) return applications;

  return applications.filter((application) => {
    const haystack = [
      application.queueNumber,
      application.businessName,
      application.ownerName,
      application.ownerEmail,
      application.status,
      application.applicationTypes?.join(' '),
      application.formData?.businessBarangay,
      application.formData?.businessCity,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(trimmedQuery);
  });
}

export function getModeLabel(mode) {
  return mode === 'api' ? 'Shared server mode' : 'Local device mode';
}

export function getModeDescription(mode) {
  return mode === 'api'
    ? 'Data is stored by the shared server, so connected users can see the same application records in real time.'
    : 'The shared server is currently unavailable, so records are only being saved on this device until the server is restored.';
}

export function safeValue(value, fallback = '—') {
  return value === null || value === undefined || value === '' ? fallback : value;
}

export function getAutomaticStaffFocus(applications = []) {
  const statusCounts = getStatusCounts(applications);
  const approvedWithoutExpiry = applications.filter((application) => {
    const hasDirectExpiry =
      application.expiryDate ||
      application.expiry_date ||
      application.permitExpiryDate ||
      application.renewalDueDate ||
      application.validUntil ||
      application.expirationDate;

    return application.status === 'Approved' && !hasDirectExpiry;
  }).length;

  const expiredCount = applications.filter((application) => {
    const expiryValue =
      application.expiryDate ||
      application.expiry_date ||
      application.permitExpiryDate ||
      application.renewalDueDate ||
      application.validUntil ||
      application.expirationDate;

    if (!expiryValue) return false;

    const expiryDate = new Date(expiryValue);
    if (Number.isNaN(expiryDate.getTime())) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiryDate.setHours(0, 0, 0, 0);
    return expiryDate < today;
  }).length;

  const expiringSoonCount = applications.filter((application) => {
    const expiryValue =
      application.expiryDate ||
      application.expiry_date ||
      application.permitExpiryDate ||
      application.renewalDueDate ||
      application.validUntil ||
      application.expirationDate;

    if (!expiryValue) return false;

    const expiryDate = new Date(expiryValue);
    if (Number.isNaN(expiryDate.getTime())) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiryDate.setHours(0, 0, 0, 0);
    const daysLeft = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
    return daysLeft >= 0 && daysLeft <= 30;
  }).length;

  if (approvedWithoutExpiry > 0) {
    return `${approvedWithoutExpiry} approved permit(s) still need expiry dates. Update those first so owner renewal reminders stay accurate.`;
  }

  if (expiredCount > 0) {
    return `${expiredCount} permit(s) are already expired. Prioritize renewal follow-ups and compliance action on those records.`;
  }

  if (expiringSoonCount > 0) {
    return `${expiringSoonCount} permit(s) are expiring within 30 days. Review them next and prepare owner reminders.`;
  }

  if (statusCounts['For Revision'] > 0) {
    return `${statusCounts['For Revision']} application(s) are waiting for owner revisions. Check resubmissions and clear blockers.`;
  }

  if (statusCounts.Pending > 0) {
    return `${statusCounts.Pending} new submission(s) are pending. Start initial review and scheduling.`;
  }

  if (statusCounts['Under Review'] > 0) {
    return `${statusCounts['Under Review']} application(s) are under review. Continue verification and move ready records forward.`;
  }

  return 'All tracked work is currently stable. Monitor new submissions and upcoming deadlines.';
}
