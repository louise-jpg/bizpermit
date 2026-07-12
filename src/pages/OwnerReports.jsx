import DashboardLayout from "../layouts/DashboardLayout";
import EmptyState from "../components/EmptyState";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useAppContext } from "../context/AppContext";
import {
  formatDate,
  formatDateTime,
  getApplicationTypeLabel,
  getOwnerApplications,
  getStatusCounts,
  safeValue,
} from "../utils/appUtils";

export default function OwnerReports() {
  const { applications, currentUser } = useAppContext();
  const ownerApplications = getOwnerApplications(applications, currentUser);
  const statusCounts = getStatusCounts(ownerApplications);

  return (
    <DashboardLayout
      role="owner"
      title="My Records"
      subtitle="View every submitted application, its schedule, and the latest staff remarks."
    >
      <div className="grid-4">
        <StatCard label="Pending" value={statusCounts.Pending} />
        <StatCard label="Under Review" value={statusCounts["Under Review"]} />
        <StatCard label="For Revision" value={statusCounts["For Revision"]} />
        <StatCard label="Approved" value={statusCounts.Approved} />
      </div>

      <section className="section-card">
        <h3 className="section-title">Application History</h3>

        {ownerApplications.length === 0 ? (
          <EmptyState
            title="No records available"
            description="Records will appear here after the owner account submits an application."
          />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Queue No.</th>
                  <th>Business</th>
                  <th>Type</th>
                  <th>Submitted</th>
                  <th>Schedule</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {ownerApplications.map((application) => (
                  <tr key={application.id}>
                    <td>{application.queueNumber}</td>
                    <td>
                      <strong>{application.businessName}</strong>
                      <div className="table-subtext">{safeValue(application.tradeName)}</div>
                    </td>
                    <td>{getApplicationTypeLabel(application)}</td>
                    <td>
                      <div>{formatDate(application.createdAt)}</div>
                      <div className="table-subtext">
                        Updated {formatDateTime(application.updatedAt)}
                      </div>
                    </td>
                    <td>
                      <div>{formatDate(application.scheduleDate)}</div>
                      <div className="table-subtext">{safeValue(application.timeSlot)}</div>
                    </td>
                    <td>
                      <StatusBadge status={application.status} />
                    </td>
                    <td>{safeValue(application.statusRemarks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
