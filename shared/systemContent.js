function createId(prefix = 'item') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const DEFAULT_REQUIREMENTS_CONTENT = {
  citizensCharter: [
    'The applicant prepares the required documents based on the selected application type.',
    'The applicant completes the online business permit form and uploads PDF copies of the requirements.',
    'The staff reviews the submission, validates the uploaded documents, and checks the business details.',
    'The staff updates the record to under review, for revision, approved, or rejected based on compliance.',
    'The applicant monitors the portal for remarks, schedule, and release instructions.',
  ],
  newBusiness: [
    'Application Form for Business Permit',
    'Barangay Clearance',
    'Barangay Business Clearance',
    'DTI/SEC/CDA Registration',
    'Latest Real Property Tax Receipt',
    'Contract of Lease or Proof of Ownership',
    'Zoning Clearance',
    'Tax Declaration',
    'Residence Certificate / Cedula',
    'Occupancy Permit (if new building)',
    'List of Employees',
    'Working Permit',
    'Sanitary Permit',
    'Health Certificate',
  ],
  renewal: [
    'Application Form for Business Permit',
    'Barangay Clearance',
    'Barangay Business Clearance',
    'Latest Real Property Tax Receipt',
    'Residence Certificate / Cedula',
    'Certificate of Gross Sales or Receipts',
    'Zoning Clearance',
    'Health Certificate',
    'Sanitary Permit',
    'Previous Business Permit',
  ],
  transfer: [
    'Existing Business Permit',
    'Transfer request letter or amended registration',
    'Updated Barangay Business Clearance',
    'Updated Zoning Clearance',
    'Updated lease contract or proof of occupancy if location changes',
  ],
  additional: [
    'Existing Business Permit',
    'Description of the additional line of business or activity',
    'Supporting clearance or permit for the added activity if applicable',
    'Updated employee list if applicable',
  ],
  verification: [
    'Barangay Clearance',
    'Barangay Business Clearance',
    'DTI/SEC/CDA Registration',
    'Zoning Clearance',
    'Sanitary Permit',
    'Health Certificate',
    'Occupancy Permit (if new building)',
    'Real Property Tax Receipt',
    'Contract of Lease (if rented)',
    'Residence Certificate',
    'List of Employees',
    'Fire Code Certificate',
  ],
};

export const DEFAULT_FEES_CONTENT = {
  fixedRate: [
    { name: 'Cell Site', amount: 2000 },
    { name: 'Billard/Pool Table', amount: 225 },
    { name: 'Computer Unit', amount: 220 },
    { name: 'Videoke Machine', amount: 550 },
    { name: 'Vending Machine', amount: 330 },
    { name: 'Videoke Bar', amount: 3850 },
    { name: 'Surfboards', amount: 330 },
    { name: 'SPA', amount: 3850 },
    { name: 'Storage', amount: 6600 },
    { name: 'Xerox Copier', amount: 330 },
    { name: 'Day & Night Club', amount: 7700 },
    { name: 'Ricemill', amount: 1650 },
    { name: 'Swimming Pool', amount: 550 },
  ],
  regulatory: [
    { name: "Mayor's Permit", amount: null },
    { name: 'Working Permit (Owner)', amount: 250 },
    { name: 'Working Permit ID', amount: null },
    { name: 'Sanitary Permit', amount: null },
    { name: 'Environmental Fee', amount: null },
    { name: 'Zoning Clearance', amount: null },
    { name: 'Barangay Business Clearance', amount: null },
    { name: 'Documentary Stamp Tax', amount: null },
    { name: 'Business Plate', amount: null },
    { name: 'Sticker', amount: null },
    { name: 'Penalty', amount: null },
    { name: 'Interest', amount: null },
  ],
  assessmentRules: [
    'The system estimates the business tax using the declared capitalization for new, transfer, and additional applications.',
    'The system estimates the business tax using the declared gross sales or receipts for renewal applications.',
    'The system adds a guide amount based on the declared business area and employee count.',
    'The final municipal assessment still depends on staff validation and the official fee schedule used by the municipality.',
  ],
};

export const DEFAULT_SYSTEM_SETTINGS = {
  staffActionReminder:
    'Prioritize approved permits without an expiry date, then follow up expired and expiring permits so owner renewal reminders stay accurate.',
  publicAnnouncement:
    'BizPermit online filing is available Monday to Friday, 8:00 AM to 5:00 PM. Keep your contact details updated for schedule and renewal notices.',
};

function normalizeRequirementList(items = []) {
  return items.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function normalizeAmount(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function normalizeFeeList(items = [], prefix = 'fee') {
  return items
    .map((item) => {
      if (typeof item === 'string') {
        const name = item.trim();
        return name ? { id: createId(prefix), name, amount: null } : null;
      }

      const name = String(item?.name ?? '').trim();
      if (!name) return null;

      return {
        id: item?.id || createId(prefix),
        name,
        amount: normalizeAmount(item?.amount),
      };
    })
    .filter(Boolean);
}

export function createDefaultContent() {
  return {
    requirements: {
      citizensCharter: [...DEFAULT_REQUIREMENTS_CONTENT.citizensCharter],
      newBusiness: [...DEFAULT_REQUIREMENTS_CONTENT.newBusiness],
      renewal: [...DEFAULT_REQUIREMENTS_CONTENT.renewal],
      transfer: [...DEFAULT_REQUIREMENTS_CONTENT.transfer],
      additional: [...DEFAULT_REQUIREMENTS_CONTENT.additional],
      verification: [...DEFAULT_REQUIREMENTS_CONTENT.verification],
    },
    fees: {
      fixedRate: normalizeFeeList(DEFAULT_FEES_CONTENT.fixedRate, 'fixed-fee'),
      regulatory: normalizeFeeList(DEFAULT_FEES_CONTENT.regulatory, 'reg-fee'),
      assessmentRules: [...DEFAULT_FEES_CONTENT.assessmentRules],
    },
  };
}

export function createDefaultSettings() {
  return { ...DEFAULT_SYSTEM_SETTINGS };
}

export function normalizeContent(content = {}) {
  const defaults = createDefaultContent();

  return {
    requirements: {
      citizensCharter: normalizeRequirementList(
        content?.requirements?.citizensCharter || defaults.requirements.citizensCharter
      ),
      newBusiness: normalizeRequirementList(
        content?.requirements?.newBusiness || defaults.requirements.newBusiness
      ),
      renewal: normalizeRequirementList(
        content?.requirements?.renewal || defaults.requirements.renewal
      ),
      transfer: normalizeRequirementList(
        content?.requirements?.transfer || defaults.requirements.transfer
      ),
      additional: normalizeRequirementList(
        content?.requirements?.additional || defaults.requirements.additional
      ),
      verification: normalizeRequirementList(
        content?.requirements?.verification || defaults.requirements.verification
      ),
    },
    fees: {
      fixedRate: normalizeFeeList(content?.fees?.fixedRate || defaults.fees.fixedRate, 'fixed-fee'),
      regulatory: normalizeFeeList(content?.fees?.regulatory || defaults.fees.regulatory, 'reg-fee'),
      assessmentRules: normalizeRequirementList(
        content?.fees?.assessmentRules || defaults.fees.assessmentRules
      ),
    },
  };
}

export function normalizeSettings(settings = {}) {
  const defaults = createDefaultSettings();

  return {
    staffActionReminder:
      String(settings?.staffActionReminder || defaults.staffActionReminder).trim() ||
      defaults.staffActionReminder,
    publicAnnouncement:
      String(settings?.publicAnnouncement || defaults.publicAnnouncement).trim() ||
      defaults.publicAnnouncement,
  };
}
