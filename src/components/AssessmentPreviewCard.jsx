import { formatCurrency } from '../utils/permitUtils';

export default function AssessmentPreviewCard({ preview, title = 'Estimated Assessment Preview' }) {
  if (!preview) {
    return null;
  }

  return (
    <section className="assessment-preview-card">
      <div className="section-header-row" style={{ marginBottom: '12px' }}>
        <div>
          <h4 className="section-title small" style={{ marginBottom: '4px' }}>
            {title}
          </h4>
          <p className="section-description">
            The system shows a provisional guide amount while staff still validates the final municipal assessment.
          </p>
        </div>
        <div className="assessment-total-pill">{formatCurrency(preview.estimatedTotal)}</div>
      </div>

      <div className="assessment-meta-grid">
        <div className="detail-item compact">
          <span>Application Type</span>
          <strong>{preview.applicationType}</strong>
        </div>
        <div className="detail-item compact">
          <span>{preview.assessmentBaseLabel}</span>
          <strong>{formatCurrency(preview.assessmentBaseValue)}</strong>
        </div>
        <div className="detail-item compact">
          <span>Business Area</span>
          <strong>{preview.businessArea ? `${preview.businessArea} sq. m` : 'Not declared'}</strong>
        </div>
        <div className="detail-item compact">
          <span>Total Employees</span>
          <strong>{preview.totalEmployees || 0}</strong>
        </div>
      </div>

      <div className="assessment-breakdown-list">
        {preview.breakdown.map((item) => (
          <div className="assessment-breakdown-row" key={item.label}>
            <span>{item.label}</span>
            <strong>{formatCurrency(item.amount)}</strong>
          </div>
        ))}
      </div>

      {(preview.assessmentRules?.length || preview.notes?.length) ? (
        <div className="assessment-notes-block">
          {preview.assessmentRules?.length ? (
            <>
              <strong className="assessment-note-title">Assessment guide used by the system</strong>
              <ul className="requirements-list">
                {preview.assessmentRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </>
          ) : null}

          {preview.notes?.length ? (
            <>
              <strong className="assessment-note-title">Important note</strong>
              <ul className="requirements-list">
                {preview.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
