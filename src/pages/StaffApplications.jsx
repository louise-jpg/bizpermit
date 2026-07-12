import { useEffect, useMemo, useState } from 'react';
import AssessmentPreviewCard from '../components/AssessmentPreviewCard';
import DashboardLayout from '../layouts/DashboardLayout';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import { useConfirmation } from '../components/ConfirmModal';
import { useAppContext } from '../context/AppContext';
import {
  formatDate,
  getApplicationTypeLabel,
  getAutomaticStaffFocus,
  getStatusCounts,
  safeValue,
} from '../utils/appUtils';
import {
  estimateAssessmentPreview,
  formatFileSize,
  getUploadedRequirements,
} from '../utils/permitUtils';

function getDateInputValue(dateValue) {
  if (!dateValue) {
    return '';
  }

  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
}

function addDays(dateValue, days) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setDate(date.getDate() + days);
  return date;
}

function getPermitExpiryDate(application) {
  const directExpiry =
    application.expiryDate ||
    application.expiry_date ||
    application.permitExpiryDate ||
    application.renewalDueDate ||
    application.validUntil ||
    application.expirationDate;

  if (directExpiry) {
    const directDate = new Date(directExpiry);
    return Number.isNaN(directDate.getTime()) ? null : directDate;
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

function getComplianceInfo(application) {
  const expiryDate = getPermitExpiryDate(application);
  const daysLeft = getDaysLeft(expiryDate);

  if (!expiryDate || daysLeft === null) {
    return {
      expiryDate: null,
      daysLeft: null,
      label: 'No Expiry Set',
      tone: '#64748b',
      bg: '#f8fafc',
    };
  }

  if (daysLeft < 0) {
    return {
      expiryDate,
      daysLeft,
      label: 'Expired',
      tone: '#b91c1c',
      bg: '#fef2f2',
    };
  }

  if (daysLeft <= 30) {
    return {
      expiryDate,
      daysLeft,
      label: 'Expiring Soon',
      tone: '#b45309',
      bg: '#fffbeb',
    };
  }

  return {
    expiryDate,
    daysLeft,
    label: 'Active',
    tone: '#166534',
    bg: '#f0fdf4',
  };
}

function getDaysLeftLabel(daysLeft) {
  if (daysLeft === null) {
    return 'Not set';
  }

  if (daysLeft < 0) {
    return `${Math.abs(daysLeft)} day(s) overdue`;
  }

  if (daysLeft === 0) {
    return 'Due today';
  }

  return `${daysLeft} day(s) left`;
}

function buildFormState(application) {
  if (!application) {
    return {
      status: 'Pending',
      statusRemarks: '',
      scheduleDate: '',
      timeSlot: '',
      expiryDate: '',
    };
  }

  return {
    status: application.status || 'Pending',
    statusRemarks: application.statusRemarks || application.status_remarks || '',
    scheduleDate: getDateInputValue(
      application.scheduleDate || application.schedule_date
    ),
    timeSlot: application.timeSlot || application.time_slot || '',
    expiryDate: getDateInputValue(
      application.expiryDate ||
        application.expiry_date ||
        application.permitExpiryDate ||
        application.renewalDueDate ||
        application.validUntil ||
        application.expirationDate
    ),
  };
}

function getDetailRows(application) {
  const formData = application?.formData || {};

  return [
    [
      { label: 'Applicant', value: application?.applicantName || `${formData.taxpayerFirstName || ''} ${formData.taxpayerLastName || ''}`.trim() },
      { label: 'Owner Email', value: application?.ownerEmail || formData.ownerEmail },
      { label: 'Business Email', value: formData.businessEmail },
      { label: 'Application Date', value: formData.dateOfApplication ? formatDate(formData.dateOfApplication) : '—' },
    ],
    [
      { label: 'Business Name', value: formData.businessName || application?.businessName },
      { label: 'Trade Name', value: formData.tradeName || application?.tradeName },
      { label: 'Organization', value: formData.kindOfOrganization },
      { label: 'Mode of Payment', value: formData.modeOfPayment || application?.modeOfPayment },
    ],
    [
      {
        label: 'Business Address',
        value: [
          formData.businessHouseNo,
          formData.businessBuildingName,
          formData.businessUnitNo,
          formData.businessStreet,
          formData.businessBarangay,
          formData.businessSubdivision,
          formData.businessCity,
          formData.businessProvince,
        ]
          .filter(Boolean)
          .join(', '),
      },
      {
        label: 'Owner Address',
        value: [
          formData.ownerHouseNo,
          formData.ownerBuildingName,
          formData.ownerUnitNo,
          formData.ownerStreet,
          formData.ownerBarangay,
          formData.ownerSubdivision,
          formData.ownerCity,
          formData.ownerProvince,
        ]
          .filter(Boolean)
          .join(', '),
      },
      { label: 'Business Contact', value: formData.businessCpNo },
      { label: 'Emergency Contact', value: `${formData.emergencyContactName || ''}${formData.emergencyContactInfo ? ` · ${formData.emergencyContactInfo}` : ''}` },
    ],
  ];
}

export default function StaffApplications() {
  const {
    applications,
    content,
    runtime,
    updateApplication,
    staffActionReminder,
  } = useAppContext();
  const { requestConfirmation, confirmationDialog } = useConfirmation();

  const [selectedId, setSelectedId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [healthFilter, setHealthFilter] = useState('All');
  const [formState, setFormState] = useState({
    status: 'Pending',
    statusRemarks: '',
    scheduleDate: '',
    timeSlot: '',
    expiryDate: '',
  });

  const sortedApplications = useMemo(() => {
    return [...applications].sort(
      (left, right) =>
        new Date(
          right.updatedAt ||
            right.updated_at ||
            right.createdAt ||
            right.created_at ||
            0
        ) -
        new Date(
          left.updatedAt ||
            left.updated_at ||
            left.createdAt ||
            left.created_at ||
            0
        )
    );
  }, [applications]);

  const decoratedApplications = useMemo(() => {
    return sortedApplications.map((application) => ({
      ...application,
      compliance: getComplianceInfo(application),
    }));
  }, [sortedApplications]);

  const filteredApplications = useMemo(() => {
    return decoratedApplications.filter((application) => {
      const haystack = [
        application.queueNumber,
        application.businessName,
        application.tradeName,
        application.trade_name,
        application.ownerName,
        application.owner_name,
        application.status,
        application.applicationType,
        application.application_type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = haystack.includes(searchTerm.trim().toLowerCase());
      const matchesStatus = statusFilter === 'All' || application.status === statusFilter;
      const matchesHealth =
        healthFilter === 'All' || application.compliance.label === healthFilter;

      return matchesSearch && matchesStatus && matchesHealth;
    });
  }, [decoratedApplications, healthFilter, searchTerm, statusFilter]);

  const selectedApplication = useMemo(() => {
    return (
      filteredApplications.find((application) => application.id === selectedId) ||
      decoratedApplications.find((application) => application.id === selectedId) ||
      filteredApplications[0] ||
      decoratedApplications[0] ||
      null
    );
  }, [decoratedApplications, filteredApplications, selectedId]);

  useEffect(() => {
    if (selectedApplication) {
      setSelectedId(selectedApplication.id);
      setFormState(buildFormState(selectedApplication));
    }
  }, [selectedApplication]);

  const statusCounts = getStatusCounts(applications);
  const expiringSoonCount = decoratedApplications.filter(
    (item) => item.compliance.label === 'Expiring Soon'
  ).length;
  const expiredCount = decoratedApplications.filter(
    (item) => item.compliance.label === 'Expired'
  ).length;
  const noExpiryCount = decoratedApplications.filter(
    (item) => item.compliance.label === 'No Expiry Set'
  ).length;
  const immediateFocus = getAutomaticStaffFocus(applications);
  const detailRows = selectedApplication ? getDetailRows(selectedApplication) : [];
  const requirementUploads = selectedApplication
    ? getUploadedRequirements(selectedApplication.formData?.requirementUploads || {})
    : [];
  const assessmentPreview = selectedApplication
    ? selectedApplication.formData?.assessmentPreview ||
      estimateAssessmentPreview(
        content,
        selectedApplication.formData || {},
        selectedApplication.businessActivities || []
      )
    : null;

  function loadApplicationToForm(application) {
    if (!application) {
      return;
    }

    setSelectedId(application.id);
    setFormState(buildFormState(application));
    setMessage('');
  }

  function handleFieldChange(event) {
    const { name, value } = event.target;

    setFormState((previous) => {
      const next = {
        ...previous,
        [name]: value,
      };

      if (name === 'status' && value === 'Approved' && !previous.expiryDate) {
        const oneYearFromToday = addDays(new Date(), 365);
        next.expiryDate = oneYearFromToday
          ? oneYearFromToday.toISOString().slice(0, 10)
          : previous.expiryDate;
      }

      return next;
    });
  }

  function handleSetOneYearExpiry() {
    const oneYearFromToday = addDays(new Date(), 365);

    if (!oneYearFromToday) {
      return;
    }

    setFormState((previous) => ({
      ...previous,
      expiryDate: oneYearFromToday.toISOString().slice(0, 10),
    }));
  }

  async function handleClearExpiry() {
    const confirmed = await requestConfirmation({
      title: 'Clear permit expiry date?',
      message: 'The expiry date will be removed from the selected permit record.',
      confirmLabel: 'Yes, Clear',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    setFormState((previous) => ({
      ...previous,
      expiryDate: '',
    }));
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!selectedApplication) {
      return;
    }

    const confirmed = await requestConfirmation({
      title: 'Save application changes?',
      message:
        'The selected application record will be updated with the new status, schedule, remarks, and expiry date.',
      confirmLabel: 'Yes, Save',
      cancelLabel: 'No',
      variant: 'primary',
    });

    if (!confirmed) {
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const payload = {
        status: formState.status,
        statusRemarks: formState.statusRemarks,
        scheduleDate: formState.scheduleDate || null,
        timeSlot: formState.timeSlot || null,
        expiryDate: formState.expiryDate || null,
      };

      await updateApplication(selectedApplication.id, payload);
      setMessage(
        runtime.emailAutomationEnabled
          ? 'Application record updated successfully. An automatic email notification was queued for the owner when needed.'
          : 'Application record updated successfully.'
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to update application.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout
      role="staff"
      title="Staff Applications"
      subtitle="Review applications, update statuses, assign schedules, and set permit expiry dates."
    >
      <div className="grid-4">
        <StatCard label="Pending" value={statusCounts.Pending} caption="Awaiting initial review" />
        <StatCard
          label="Under Review"
          value={statusCounts['Under Review']}
          caption="Currently assessed by staff"
        />
        <StatCard
          label="Expiring Soon"
          value={expiringSoonCount}
          caption="Permits due within 30 days"
        />
        <StatCard
          label="No Expiry Set"
          value={noExpiryCount}
          caption="Approved or tracked permits missing expiry"
        />
      </div>

      <div className="split-layout">
        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Processing Board</h3>
              <p className="section-description">
                Search, filter, and select a record from the queue, then update its
                status, schedule, remarks, and expiry date.
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <input
              type="text"
              placeholder="Search by queue no., business, owner, or type"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Under Review">Under Review</option>
              <option value="For Revision">For Revision</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select value={healthFilter} onChange={(event) => setHealthFilter(event.target.value)}>
              <option value="All">All Permit Health</option>
              <option value="Active">Active</option>
              <option value="Expiring Soon">Expiring Soon</option>
              <option value="Expired">Expired</option>
              <option value="No Expiry Set">No Expiry Set</option>
            </select>
          </div>

          {filteredApplications.length === 0 ? (
            <EmptyState
              title="No matching applications"
              description="Try changing the search term or filters."
            />
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Queue No.</th>
                    <th>Business</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Expiry</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.map((application) => {
                    const isSelected = selectedId === application.id;

                    return (
                      <tr
                        key={application.id}
                        style={{ background: isSelected ? '#eff6ff' : 'transparent' }}
                      >
                        <td>{application.queueNumber}</td>
                        <td>
                          <strong>{application.businessName}</strong>
                          <div className="table-subtext">
                            {safeValue(application.tradeName || application.trade_name)}
                          </div>
                          <div className="table-subtext">{getApplicationTypeLabel(application)}</div>
                        </td>
                        <td>{safeValue(application.ownerName || application.owner_name)}</td>
                        <td>
                          <StatusBadge status={application.status} />
                        </td>
                        <td>
                          {application.compliance.expiryDate ? (
                            <>
                              <div>{formatDate(application.compliance.expiryDate)}</div>
                              <div className="table-subtext">
                                {getDaysLeftLabel(application.compliance.daysLeft)}
                              </div>
                            </>
                          ) : (
                            <>
                              <div>Not set</div>
                              <div className="table-subtext">Needs staff action</div>
                            </>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => loadApplicationToForm(application)}
                          >
                            {isSelected ? 'Selected' : 'Edit'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="section-card">
          <h3 className="section-title">Update Selected Record</h3>

          {!selectedApplication ? (
            <EmptyState
              title="No selected record"
              description="Choose an application from the processing board to update it."
            />
          ) : (
            <form onSubmit={handleSave} className="detail-stack">
              <div className="detail-item">
                <span>Queue Number</span>
                <strong>{selectedApplication.queueNumber}</strong>
              </div>

              <div className="detail-item">
                <span>Business Name</span>
                <strong>{selectedApplication.businessName}</strong>
              </div>

              <div className="detail-item">
                <span>Owner</span>
                <strong>
                  {safeValue(selectedApplication.ownerName || selectedApplication.owner_name)}
                </strong>
              </div>

              <div className="detail-item">
                <span>Current Permit Health</span>
                <strong style={{ color: selectedApplication.compliance.tone }}>
                  {selectedApplication.compliance.label}
                </strong>
              </div>

              {runtime.emailAutomationEnabled ? (
                <div className="detail-item" style={{ background: '#eff6ff' }}>
                  <span>Automated Owner Email</span>
                  <strong>
                    Status updates and renewal reminders will be sent automatically through {safeValue(runtime.emailProvider)}.
                  </strong>
                </div>
              ) : null}

              <label className="form-field">
                <span>Status</span>
                <select name="status" value={formState.status} onChange={handleFieldChange}>
                  <option value="Pending">Pending</option>
                  <option value="Under Review">Under Review</option>
                  <option value="For Revision">For Revision</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </label>

              <label className="form-field">
                <span>Schedule Date</span>
                <input
                  type="date"
                  name="scheduleDate"
                  value={formState.scheduleDate}
                  onChange={handleFieldChange}
                />
              </label>

              <label className="form-field">
                <span>Time Slot</span>
                <input
                  type="text"
                  name="timeSlot"
                  value={formState.timeSlot}
                  onChange={handleFieldChange}
                  placeholder="e.g. 9:00 AM - 10:00 AM"
                />
              </label>

              <label className="form-field">
                <span>Permit Expiry Date</span>
                <input
                  type="date"
                  name="expiryDate"
                  value={formState.expiryDate}
                  onChange={handleFieldChange}
                />
              </label>

              <div className="action-row">
                <button type="button" className="secondary-btn" onClick={handleSetOneYearExpiry}>
                  Set +1 Year
                </button>
                <button type="button" className="secondary-btn" onClick={handleClearExpiry}>
                  Clear Expiry
                </button>
              </div>

              <label className="form-field">
                <span>Staff Remarks</span>
                <textarea
                  name="statusRemarks"
                  rows="4"
                  value={formState.statusRemarks}
                  onChange={handleFieldChange}
                  placeholder="Add review notes, revision instructions, or approval remarks"
                />
              </label>

              {message ? (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: '#f8fafc',
                    fontWeight: 600,
                  }}
                >
                  {message}
                </div>
              ) : null}

              <div className="action-row">
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      <section className="section-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-title">Application Details</h3>
            <p className="section-description">
              This view shows the actual information the applicant submitted so staff can review the record without opening a separate form.
            </p>
          </div>
        </div>

        {!selectedApplication ? (
          <EmptyState
            title="No selected application"
            description="Select a record from the processing board to review the submitted form details."
          />
        ) : (
          <div className="detail-stack">
            {detailRows.map((row, rowIndex) => (
              <div className="grid-2" key={`detail-row-${rowIndex}`}>
                {row.map((item) => (
                  <div className="detail-item" key={item.label}>
                    <span>{item.label}</span>
                    <strong>{safeValue(item.value)}</strong>
                  </div>
                ))}
              </div>
            ))}

            <div className="section-card compact" style={{ marginBottom: 0 }}>
              <h4 className="section-title small">Business Activities</h4>
              {selectedApplication.businessActivities?.length ? (
                <div className="table-wrapper">
                  <table className="data-table compact-data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Line of Business</th>
                        <th>Units</th>
                        <th>Capitalization</th>
                        <th>Gross Sales</th>
                        <th>Essential</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedApplication.businessActivities.map((activity, index) => (
                        <tr key={`${selectedApplication.id}-activity-${index}`}>
                          <td>{safeValue(activity.code)}</td>
                          <td>{safeValue(activity.lineOfBusiness)}</td>
                          <td>{safeValue(activity.noOfUnits)}</td>
                          <td>{safeValue(activity.capitalization)}</td>
                          <td>{safeValue(activity.grossSales)}</td>
                          <td>{activity.essential ? 'Yes' : 'No'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No business activities saved"
                  description="The applicant did not provide business activity rows for this record."
                />
              )}
            </div>

            <div className="section-card compact" style={{ marginBottom: 0 }}>
              <h4 className="section-title small">Assessment Preview</h4>
              {assessmentPreview ? (
                <AssessmentPreviewCard preview={assessmentPreview} title="Assessment guide visible to staff" />
              ) : (
                <EmptyState
                  title="No assessment preview yet"
                  description="The system shows the provisional amount after the application form captures enough information."
                />
              )}
            </div>

            <div className="section-card compact" style={{ marginBottom: 0 }}>
              <h4 className="section-title small">Uploaded Requirement PDFs</h4>
              {requirementUploads.length ? (
                <div className="detail-stack">
                  {requirementUploads.map((upload) => (
                    <div className="uploaded-file-row" key={upload.key}>
                      <div>
                        <strong>{upload.label || upload.name}</strong>
                        <div className="table-subtext">
                          {upload.name} · {formatFileSize(upload.size)}
                        </div>
                      </div>
                      <div className="action-row compact">
                        <a
                          className="secondary-btn"
                          href={upload.dataUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open PDF
                        </a>
                        <a className="primary-btn" href={upload.dataUrl} download={upload.name}>
                          Download PDF
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No requirement PDF is uploaded"
                  description="The uploaded requirement list appears here after the applicant selects PDF files in the form."
                />
              )}
            </div>

            <div className="section-card compact" style={{ marginBottom: 0 }}>
              <h4 className="section-title small">Status Timeline</h4>
              <div className="timeline-list">
                {(selectedApplication.timeline || []).map((entry) => (
                  <div className="timeline-item" key={entry.id || `${selectedApplication.id}-${entry.timestamp}`}>
                    <div className="timeline-dot" />
                    <div>
                      <strong>{entry.status}</strong>
                      <div className="table-subtext">
                        {safeValue(entry.note)} · {safeValue(entry.actorName)} ·{' '}
                        {safeValue(formatDate(entry.timestamp))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="section-card">
        <h3 className="section-title">Staff Priorities</h3>
        <div className="detail-stack">
          <div className="detail-item">
            <span>Immediate Focus</span>
            <strong>{immediateFocus}</strong>
          </div>
          <div className="detail-item">
            <span>Admin Reminder</span>
            <strong>{staffActionReminder}</strong>
          </div>
          <div className="detail-item">
            <span>Expired Records</span>
            <strong>{expiredCount}</strong>
          </div>
          <div className="detail-item">
            <span>Expiring Soon</span>
            <strong>{expiringSoonCount}</strong>
          </div>
          <div className="detail-item">
            <span>Missing Expiry Date</span>
            <strong>{noExpiryCount}</strong>
          </div>
        </div>
      </section>
      {confirmationDialog}
    </DashboardLayout>
  );
}
