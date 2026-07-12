export const APPLICATION_STATUSES = [
  "Pending",
  "Under Review",
  "For Revision",
  "Approved",
  "Rejected",
];

export const TIME_SLOTS = [
  "8:00 AM – 9:00 AM",
  "9:00 AM – 10:00 AM",
  "10:00 AM – 11:00 AM",
  "1:00 PM – 2:00 PM",
  "2:00 PM – 3:00 PM",
];

function createId(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function toIsoDate(dateValue = new Date()) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function getApplicationTypeLabel(application) {
  return application?.applicationTypes?.length
    ? application.applicationTypes.join(", ")
    : "Unspecified";
}

export function getApplicantName(formData = {}, currentUser = {}) {
  const fullName = [
    formData.taxpayerFirstName,
    formData.taxpayerMiddleName,
    formData.taxpayerLastName,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return fullName || currentUser.name || currentUser.email || "Unknown Applicant";
}

export function getNextScheduleDate(existingApplications = [], now = new Date()) {
  const base = new Date(now);
  base.setDate(base.getDate() + 1 + (existingApplications.length % 4));
  return toIsoDate(base);
}

export function generateQueueNumber(existingApplications = [], now = new Date()) {
  const year = new Date(now).getFullYear();
  const sequence = String(existingApplications.length + 1001).padStart(4, "0");
  return `SJLU-${year}-${sequence}`;
}

export function createTimelineEntry({
  status,
  note,
  actorName,
  timestamp = new Date().toISOString(),
}) {
  return {
    id: createId("tl"),
    status,
    note,
    actorName,
    timestamp,
  };
}

export function buildApplicationRecord({
  payload,
  currentUser,
  existingApplications = [],
  now = new Date(),
}) {
  const formData = { ...(payload?.formData || {}) };
  const businessActivities = (payload?.businessActivities || []).filter((activity) =>
    Object.values(activity || {}).some((value) => {
      if (typeof value === "boolean") return value;
      return String(value ?? "").trim() !== "";
    })
  );

  const timestamp = new Date(now).toISOString();
  const scheduleDate = payload?.scheduleDate || getNextScheduleDate(existingApplications, now);
  const timeSlot =
    payload?.timeSlot ||
    TIME_SLOTS[existingApplications.length % TIME_SLOTS.length] ||
    TIME_SLOTS[0];
  const applicationType = formData.applicationTypes?.[0] || "Application";
  const ownerName = currentUser?.name || currentUser?.email || "Business Owner";
  const applicantName = getApplicantName(formData, currentUser);

  return {
    id: createId("app"),
    queueNumber: generateQueueNumber(existingApplications, now),
    ownerId: currentUser?.id || "owner-local",
    ownerEmail: currentUser?.email || formData.ownerEmail || "",
    ownerName,
    applicantName,
    businessName: formData.businessName?.trim() || "Unnamed Business",
    tradeName: formData.tradeName?.trim() || "",
    applicationTypes: formData.applicationTypes || [],
    transferTypes: formData.transferTypes || [],
    amendments: formData.amendments || [],
    modeOfPayment: formData.modeOfPayment || "",
    status: "Pending",
    statusRemarks: `Awaiting staff review for this ${applicationType.toLowerCase()} request.`,
    assignedStaffName: "",
    scheduleDate,
    timeSlot,
    dateOfApplication: formData.dateOfApplication || toIsoDate(now),
    businessActivities,
    formData: {
      ...formData,
      ownerEmail: formData.ownerEmail || currentUser?.email || "",
    },
    createdAt: timestamp,
    updatedAt: timestamp,
    lastUpdatedBy: ownerName,
    timeline: [
      createTimelineEntry({
        status: "Pending",
        note: "Application submitted online.",
        actorName: ownerName,
        timestamp,
      }),
    ],
  };
}

function hasOwn(changes, fieldName) {
  return Object.prototype.hasOwnProperty.call(changes, fieldName);
}

function normalizeNullableText(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const normalizedValue = String(value).trim();
  return normalizedValue ? normalizedValue : null;
}

export function applyStatusUpdate({
  application,
  changes = {},
  actorName = "System",
  now = new Date(),
}) {
  const timestamp = new Date(now).toISOString();
  const nextStatus = hasOwn(changes, "status")
    ? changes.status || application.status
    : application.status;
  const nextStatusRemarks = hasOwn(changes, "statusRemarks")
    ? normalizeNullableText(changes.statusRemarks)
    : application.statusRemarks || null;
  const defaultNote =
    nextStatus === application.status
      ? "Application details updated."
      : `Status changed to ${nextStatus}.`;
  const note = normalizeNullableText(changes.note) || nextStatusRemarks || defaultNote;

  const timelineEntry = createTimelineEntry({
    status: nextStatus,
    note,
    actorName,
    timestamp,
  });

  const nextAssignedStaffName = hasOwn(changes, "assignedStaffName")
    ? normalizeNullableText(changes.assignedStaffName) || actorName
    : application.assignedStaffName || actorName;
  const nextScheduleDate = hasOwn(changes, "scheduleDate")
    ? changes.scheduleDate
    : application.scheduleDate ?? null;
  const nextTimeSlot = hasOwn(changes, "timeSlot")
    ? changes.timeSlot
    : application.timeSlot ?? null;
  const nextExpiryDate = hasOwn(changes, "expiryDate")
    ? changes.expiryDate
    : application.expiryDate ?? null;
  const nextApprovedAt =
    nextStatus === "Approved"
      ? application.approvedAt || application.approved_at || timestamp
      : application.approvedAt || application.approved_at || null;

  return {
    ...application,
    status: nextStatus,
    statusRemarks: nextStatusRemarks,
    assignedStaffName: nextAssignedStaffName,
    scheduleDate: nextScheduleDate,
    timeSlot: nextTimeSlot,
    expiryDate: nextExpiryDate,
    approvedAt: nextApprovedAt,
    updatedAt: timestamp,
    lastUpdatedBy: actorName,
    timeline: [timelineEntry, ...(application.timeline || [])],
  };
}
