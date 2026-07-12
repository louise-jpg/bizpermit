function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toSafeText(value, fallback = '—') {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}


function addDays(dateValue, days) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setDate(date.getDate() + days);
  return date;
}

function getPermitExpiryDate(application = {}) {
  const directExpiry =
    application.expiryDate ||
    application.expiry_date ||
    application.permitExpiryDate ||
    application.renewalDueDate ||
    application.validUntil ||
    application.expirationDate;

  if (directExpiry) {
    const parsed = new Date(directExpiry);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  if (application.status === 'Approved') {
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

export function getPermitHealthLabel(application = {}) {
  const expiryDate = getPermitExpiryDate(application);
  const daysLeft = getDaysLeft(expiryDate);

  if (!expiryDate || daysLeft === null) {
    return 'No Expiry Set';
  }

  if (daysLeft < 0) {
    return 'Expired';
  }

  if (daysLeft <= 30) {
    return 'Expiring Soon';
  }

  return 'Active';
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'To be assessed';
  }

  return `PHP ${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatFileSize(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) {
    return '0 KB';
  }

  if (value < 1024) {
    return `${value} B`;
  }

  const units = ['KB', 'MB', 'GB'];
  let size = value / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The PDF file does not load correctly.'));
    reader.readAsDataURL(file);
  });
}

function createRequirementRecord(title, index) {
  const cleanTitle = String(title || '').trim();
  return {
    key: getRequirementUploadKey(cleanTitle, index),
    title: cleanTitle,
  };
}

function uniqueItems(items = []) {
  const seen = new Set();
  return items.filter((item) => {
    const normalized = String(item || '').trim().toLowerCase();
    if (!normalized || seen.has(normalized)) {
      return false;
    }
    seen.add(normalized);
    return true;
  });
}

export function getRequirementUploadKey(item, index = 0) {
  const slug = String(item || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${slug || 'requirement'}-${index + 1}`;
}

export function getApplicationRequirementList(content = {}, formData = {}) {
  const requirementGroups = content?.requirements || {};
  const applicationTypes = formData?.applicationTypes?.length
    ? formData.applicationTypes
    : [];

  const items = [];

  applicationTypes.forEach((type) => {
    if (type === 'New') {
      items.push(...(requirementGroups.newBusiness || []));
    }

    if (type === 'Renewal') {
      items.push(...(requirementGroups.renewal || []));
    }

    if (type === 'Transfer') {
      items.push(...(requirementGroups.transfer || []));

      if (formData?.transferTypes?.includes('Location')) {
        items.push('Updated lease contract or proof of occupancy for the new business address');
      }

      if (formData?.transferTypes?.includes('Ownership')) {
        items.push('Proof of ownership transfer, board resolution, or deed of assignment');
      }
    }

    if (type === 'Additional') {
      items.push(...(requirementGroups.additional || []));
    }
  });

  return uniqueItems(items).map((item, index) => createRequirementRecord(item, index));
}

export function getUploadedRequirements(uploadMap = {}) {
  return Object.entries(uploadMap || {})
    .map(([key, value]) => ({
      key,
      ...value,
    }))
    .filter((entry) => entry?.dataUrl && entry?.name);
}

export function estimateAssessmentPreview(content = {}, formData = {}, businessActivities = []) {
  const filteredActivities = (businessActivities || []).filter((activity) =>
    Object.values(activity || {}).some((value) => {
      if (typeof value === 'boolean') {
        return value;
      }
      return String(value ?? '').trim() !== '';
    })
  );

  const applicationType = formData?.applicationTypes?.[0] || 'New';
  const totalCapitalization = filteredActivities.reduce(
    (sum, activity) => sum + toNumber(activity?.capitalization),
    0
  );
  const totalGrossSales = filteredActivities.reduce(
    (sum, activity) => sum + toNumber(activity?.grossSales),
    0
  );
  const businessArea = toNumber(formData?.businessArea);
  const totalEmployees = toNumber(formData?.totalEmployees);
  const ownerWorkingPermit =
    (content?.fees?.regulatory || []).find((item) =>
      String(item?.name || '').toLowerCase().includes('working permit (owner)')
    )?.amount || 250;

  const usesGrossSales = applicationType === 'Renewal';
  const assessmentBaseValue = usesGrossSales ? totalGrossSales : totalCapitalization;
  const provisionalTax = assessmentBaseValue
    ? Math.max(assessmentBaseValue * (usesGrossSales ? 0.0015 : 0.002), usesGrossSales ? 600 : 750)
    : 0;
  const areaAssessment = businessArea > 0 ? Math.min(Math.max(businessArea * 4, 150), 2500) : 0;
  const employeePermitGuide = totalEmployees > 0 ? totalEmployees * 75 : 0;
  const estimatedTotal = provisionalTax + areaAssessment + ownerWorkingPermit + employeePermitGuide;

  const assessmentRules = content?.fees?.assessmentRules || [];

  return {
    applicationType,
    usesGrossSales,
    assessmentBaseLabel: usesGrossSales
      ? 'Declared gross sales or receipts'
      : 'Declared capitalization',
    assessmentBaseValue,
    totalCapitalization,
    totalGrossSales,
    businessArea,
    totalEmployees,
    breakdown: [
      {
        label: usesGrossSales
          ? 'Provisional business tax guide from declared gross sales'
          : 'Provisional business tax guide from declared capitalization',
        amount: provisionalTax,
      },
      {
        label: 'Business area guide amount',
        amount: areaAssessment,
      },
      {
        label: 'Owner working permit reference amount',
        amount: ownerWorkingPermit,
      },
      {
        label: 'Employee working permit guide amount',
        amount: employeePermitGuide,
      },
    ],
    estimatedTotal,
    assessmentRules,
    notes: [
      'This preview uses the declared capitalization, declared gross sales, employee count, and business area.',
      'The final amount still depends on staff validation and the official municipal assessment schedule.',
    ],
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

function createCsvContent(rows = []) {
  if (!rows.length) {
    return 'Queue Number,Business Name,Status\n';
  }

  const headers = Object.keys(rows[0]);
  const lines = [headers.join(',')];

  rows.forEach((row) => {
    lines.push(headers.map((header) => escapeCsvCell(row[header])).join(','));
  });

  return `${lines.join('\n')}\n`;
}

export function downloadCsv(filename, rows = []) {
  if (typeof window === 'undefined') {
    return;
  }

  const blob = new Blob([createCsvContent(rows)], { type: 'text/csv;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

function getAssessmentTotalForApplication(application, content) {
  const preview =
    application?.formData?.assessmentPreview ||
    estimateAssessmentPreview(content, application?.formData || {}, application?.businessActivities || []);

  return preview?.estimatedTotal || 0;
}

export function buildApplicationCsvRows(applications = [], content = {}) {
  return (applications || []).map((application) => {
    const uploads = getUploadedRequirements(application?.formData?.requirementUploads || {});
    const assessmentTotal = getAssessmentTotalForApplication(application, content);

    return {
      'Queue Number': toSafeText(application?.queueNumber),
      'Business Name': toSafeText(application?.businessName),
      'Trade Name': toSafeText(application?.tradeName || application?.formData?.tradeName),
      'Owner Name': toSafeText(application?.ownerName),
      'Owner Email': toSafeText(application?.ownerEmail || application?.formData?.ownerEmail),
      'Application Type': toSafeText(
        application?.applicationTypes?.length ? application.applicationTypes.join(', ') : 'Unspecified'
      ),
      Status: toSafeText(application?.status),
      'Schedule Date': toSafeText(application?.scheduleDate),
      'Time Slot': toSafeText(application?.timeSlot),
      'Business Area': toSafeText(application?.formData?.businessArea),
      'Estimated Assessment': assessmentTotal ? assessmentTotal.toFixed(2) : '0.00',
      'Uploaded PDF Count': uploads.length,
      'Created At': toSafeText(application?.createdAt),
      'Updated At': toSafeText(application?.updatedAt),
      Remarks: toSafeText(application?.statusRemarks),
    };
  });
}
