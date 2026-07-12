import { useEffect, useState } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAppContext } from '../context/AppContext';
import { useConfirmation } from '../components/ConfirmModal';

function createDraftFee() {
  return {
    id: `draft-fee-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    amount: '',
  };
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 3.75A1.75 1.75 0 0 0 7.25 5.5v.25H4.5a.75.75 0 0 0 0 1.5h.88l.83 11.1A2 2 0 0 0 8.2 20.2h7.6a2 2 0 0 0 1.99-1.85l.83-11.1h.88a.75.75 0 0 0 0-1.5h-2.75V5.5A1.75 1.75 0 0 0 15 3.75H9Zm6.25 2H8.75V5.5a.25.25 0 0 1 .25-.25h6a.25.25 0 0 1 .25.25v.25Zm-5 4.25a.75.75 0 0 0-1.5 0v6a.75.75 0 0 0 1.5 0v-6Zm4 0a.75.75 0 0 0-1.5 0v6a.75.75 0 0 0 1.5 0v-6Z" />
    </svg>
  );
}

function RequirementEditor({ title, items, onChange, helperText, onDeleteRequest }) {
  function updateItem(index, value) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? value : item)));
  }

  return (
    <section className="section-card compact-editor-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          {helperText ? <p className="section-description">{helperText}</p> : null}
        </div>
        <button type="button" className="secondary-btn" onClick={() => onChange([...items, ''])}>
          Add Item
        </button>
      </div>

      <div className="compact-editor-list">
        {items.map((item, index) => (
          <div key={`${title}-${index}`} className="compact-editor-row">
            <input
              type="text"
              value={item}
              onChange={(event) => updateItem(index, event.target.value)}
              placeholder="Enter requirement or step"
            />
            <button
              type="button"
              className="icon-action-btn danger"
              onClick={() => onDeleteRequest(index)}
              aria-label={`Delete ${title} item ${index + 1}`}
              title="Delete item"
            >
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function FeeEditor({ title, items, onChange, onDeleteRequest }) {
  function updateRow(index, field, value) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)));
  }

  return (
    <section className="section-card compact-editor-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="section-description">
            Updates here appear in the public page, owner page, and staff reference pages.
          </p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => onChange([...items, createDraftFee()])}>
          Add Fee
        </button>
      </div>

      <div className="table-wrapper">
        <table className="data-table compact-data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
              <th className="compact-action-cell">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.id || `${title}-${index}`}>
                <td>
                  <input
                    type="text"
                    value={item.name || ''}
                    onChange={(event) => updateRow(index, 'name', event.target.value)}
                    placeholder="Fee name"
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.amount ?? ''}
                    onChange={(event) => updateRow(index, 'amount', event.target.value)}
                    placeholder="Leave blank if staff assesses the amount later"
                  />
                </td>
                <td className="compact-action-cell">
                  <button
                    type="button"
                    className="icon-action-btn danger"
                    onClick={() => onDeleteRequest(index)}
                    aria-label={`Delete ${title} row ${index + 1}`}
                    title="Delete fee"
                  >
                    <TrashIcon />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function StaffContentManager() {
  const { content, updateContentCatalog } = useAppContext();
  const [draft, setDraft] = useState(content);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const { requestConfirmation, confirmationDialog } = useConfirmation();

  useEffect(() => {
    setDraft(content);
  }, [content]);

  async function handleSave() {
    const confirmed = await requestConfirmation({
      title: 'Save requirements and fees?',
      message: 'This updates the owner workspace, public page, and staff reference page.',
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
      await updateContentCatalog(draft);
      setMessage('The latest requirements, charter steps, and fee guides now appear across the system.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The content does not save correctly.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteRequirement(sectionKey, index) {
    const confirmed = await requestConfirmation({
      title: 'Delete this entry?',
      message: 'This item will be removed from the shared content list.',
      confirmLabel: 'Yes, Delete',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    setDraft((previous) => ({
      ...previous,
      requirements: {
        ...previous.requirements,
        [sectionKey]: previous.requirements[sectionKey].filter((_, itemIndex) => itemIndex !== index),
      },
    }));
  }

  async function confirmDeleteFee(sectionKey, index) {
    const confirmed = await requestConfirmation({
      title: 'Delete this fee row?',
      message: 'This fee line will be removed from the published fee schedule.',
      confirmLabel: 'Yes, Delete',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    setDraft((previous) => ({
      ...previous,
      fees: {
        ...previous.fees,
        [sectionKey]: previous.fees[sectionKey].filter((_, itemIndex) => itemIndex !== index),
      },
    }));
  }

  async function confirmDeleteAssessmentRule(index) {
    const confirmed = await requestConfirmation({
      title: 'Delete this assessment rule?',
      message: 'This guide line will be removed from the published assessment notes.',
      confirmLabel: 'Yes, Delete',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    setDraft((previous) => ({
      ...previous,
      fees: {
        ...previous.fees,
        assessmentRules: previous.fees.assessmentRules.filter((_, itemIndex) => itemIndex !== index),
      },
    }));
  }

  return (
    <>
      <DashboardLayout
        role="staff"
        title="Requirements and Fees"
        subtitle="Maintain the Citizens Charter steps, requirement lists, and fee guides shown to owners and visitors."
      >
        <section className="section-card" style={{ marginBottom: '20px' }}>
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Publishing Note</h3>
              <p className="section-description">
                Changes saved here update the owner workspace and the main website immediately.
              </p>
            </div>
            <button type="button" className="primary-btn" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save All Changes'}
            </button>
          </div>

          {message ? <div className="inline-feedback-card">{message}</div> : null}
        </section>

        <RequirementEditor
          title="Citizens Charter Flow"
          items={draft?.requirements?.citizensCharter || []}
          helperText="These steps explain the permit flow used by the municipality and the system."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, citizensCharter: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('citizensCharter', index)}
        />

        <RequirementEditor
          title="Requirements for New Business"
          items={draft?.requirements?.newBusiness || []}
          helperText="Use one line per requirement for brand-new permit applications."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, newBusiness: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('newBusiness', index)}
        />

        <RequirementEditor
          title="Requirements for Renewal"
          items={draft?.requirements?.renewal || []}
          helperText="These appear in the renewal guide for returning business owners."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, renewal: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('renewal', index)}
        />

        <RequirementEditor
          title="Requirements for Transfer"
          items={draft?.requirements?.transfer || []}
          helperText="These apply when ownership or location changes."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, transfer: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('transfer', index)}
        />

        <RequirementEditor
          title="Requirements for Additional Activity"
          items={draft?.requirements?.additional || []}
          helperText="These appear when the applicant adds a new line of business or activity."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, additional: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('additional', index)}
        />

        <RequirementEditor
          title="Document Verification Checklist"
          items={draft?.requirements?.verification || []}
          helperText="This list helps staff and owners check the same supporting documents."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              requirements: { ...previous.requirements, verification: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteRequirement('verification', index)}
        />

        <FeeEditor
          title="Fixed Rate Fees"
          items={draft?.fees?.fixedRate || []}
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              fees: { ...previous.fees, fixedRate: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteFee('fixedRate', index)}
        />

        <FeeEditor
          title="Regulatory Fees and Charges"
          items={draft?.fees?.regulatory || []}
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              fees: { ...previous.fees, regulatory: items },
            }))
          }
          onDeleteRequest={(index) => confirmDeleteFee('regulatory', index)}
        />

        <RequirementEditor
          title="Provisional Assessment Guide"
          items={draft?.fees?.assessmentRules || []}
          helperText="These notes explain the automated guide amount shown in the application form."
          onChange={(items) =>
            setDraft((previous) => ({
              ...previous,
              fees: { ...previous.fees, assessmentRules: items },
            }))
          }
          onDeleteRequest={confirmDeleteAssessmentRule}
        />
      </DashboardLayout>
      {confirmationDialog}
    </>
  );
}
