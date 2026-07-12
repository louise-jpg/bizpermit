import DashboardLayout from '../layouts/DashboardLayout';
import { useAppContext } from '../context/AppContext';
import { formatCurrency } from '../utils/permitUtils';

function RequirementGroup({ title, items = [] }) {
  return (
    <div className="section-card">
      <h3 className="section-title">{title}</h3>
      <ul className="requirements-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export default function RequirementsAndFees() {
  const { content } = useAppContext();
  const requirements = content?.requirements || {};
  const fees = content?.fees || {};

  return (
    <DashboardLayout
      role="owner"
      title="Requirements and Fees"
      subtitle="Review the latest Citizens Charter steps, application-specific requirements, fee schedule, and provisional assessment guide maintained inside the system."
    >
      <div className="section-card">
        <h3 className="section-title">Citizens Charter Flow</h3>
        <ol className="charter-list">
          {(requirements.citizensCharter || []).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </div>

      <div className="grid-2">
        <RequirementGroup title="Requirements for New Business" items={requirements.newBusiness || []} />
        <RequirementGroup title="Requirements for Renewal" items={requirements.renewal || []} />
        <RequirementGroup title="Requirements for Transfer" items={requirements.transfer || []} />
        <RequirementGroup title="Requirements for Additional Activity" items={requirements.additional || []} />
      </div>

      <div className="section-card">
        <h3 className="section-title">Document Verification Checklist</h3>
        <ul className="requirements-list two-col">
          {(requirements.verification || []).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="section-card">
        <h3 className="section-title">Fixed Rate Fees</h3>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(fees.fixedRate || []).map((item) => (
                <tr key={item.id || item.name}>
                  <td>{item.name}</td>
                  <td>{formatCurrency(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-card">
        <h3 className="section-title">Regulatory Fees and Charges</h3>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(fees.regulatory || []).map((item) => (
                <tr key={item.id || item.name}>
                  <td>{item.name}</td>
                  <td>{formatCurrency(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-card">
        <h3 className="section-title">Provisional Assessment Guide</h3>
        <p className="section-description">
          The system computes a guide amount from the declared capitalization, gross sales or receipts, business area, and employee count while staff still validates the final assessment.
        </p>
        <ul className="requirements-list">
          {(fees.assessmentRules || []).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>
    </DashboardLayout>
  );
}
