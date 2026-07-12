import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import EmptyState from '../components/EmptyState';
import StatCard from '../components/StatCard';
import { useConfirmation } from '../components/ConfirmModal';
import { useAppContext } from '../context/AppContext';
import { PASSWORD_REQUIREMENTS_TEXT } from '../../shared/accountModel.js';
import { safeValue } from '../utils/appUtils';

function getUserDisplayName(user) {
  return (
    user.name ||
    user.fullName ||
    user.full_name ||
    user.businessName ||
    user.business_name ||
    'Unnamed User'
  );
}

function getUserOfficeOrBusiness(user) {
  return (
    user.officeName ||
    user.office_name ||
    user.businessName ||
    user.business_name ||
    'Not specified'
  );
}

const EMPTY_CREATE_FORM = {
  name: '',
  email: '',
  role: 'owner',
  businessName: '',
  officeName: '',
  password: '',
  recoveryAnswer: '',
};

export default function AdminUsers() {
  const {
    applications,
    createManagedUser,
    currentUser,
    dataMode,
    resetData,
    updateUserRecord,
    users,
  } = useAppContext();
  const { requestConfirmation, confirmationDialog } = useConfirmation();

  const [feedback, setFeedback] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);
  const [selectedResetUserId, setSelectedResetUserId] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const userRows = useMemo(() => {
    return users.map((user) => {
      const ownedApplications = applications.filter((application) => {
        return (
          application.ownerEmail === user.email ||
          application.owner_email === user.email ||
          application.ownerId === user.id ||
          application.owner_id === user.id
        );
      });

      const approvedCount = ownedApplications.filter(
        (application) => application.status === 'Approved'
      ).length;

      const activeQueueCount = ownedApplications.filter((application) => {
        return (
          application.status === 'Pending' ||
          application.status === 'Under Review' ||
          application.status === 'For Revision'
        );
      }).length;

      return {
        ...user,
        displayName: getUserDisplayName(user),
        officeOrBusiness: getUserOfficeOrBusiness(user),
        applicationCount: ownedApplications.length,
        approvedCount,
        activeQueueCount,
      };
    });
  }, [applications, users]);

  const filteredUsers = useMemo(() => {
    return userRows.filter((user) => {
      const haystack = [user.displayName, user.email, user.role, user.officeOrBusiness]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = haystack.includes(searchTerm.trim().toLowerCase());
      const matchesRole = roleFilter === 'All' || user.role === roleFilter;

      return matchesSearch && matchesRole;
    });
  }, [roleFilter, searchTerm, userRows]);

  const selectedResetUser = filteredUsers.find((user) => user.id === selectedResetUserId) ||
    userRows.find((user) => user.id === selectedResetUserId) ||
    null;

  const ownerCount = users.filter((user) => user.role === 'owner').length;
  const staffCount = users.filter((user) => user.role === 'staff').length;
  const adminCount = users.filter((user) => user.role === 'admin').length;

  async function handleResetSystem() {
    const confirmed = await requestConfirmation({
      title: 'Restore seed data?',
      message: 'This will reset users, applications, requirements, and settings back to the seed data.',
      confirmLabel: 'Yes, Restore',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    try {
      await resetData();
      setFeedback('System seed data restored successfully.');
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : 'Unable to restore system seed data.'
      );
    }
  }

  async function handleCreateUser(event) {
    event.preventDefault();

    const confirmed = await requestConfirmation({
      title: 'Create this user account?',
      message: 'A new BizPermit account will be created using the provided Gmail address.',
      confirmLabel: 'Yes, Create',
      cancelLabel: 'No',
      variant: 'primary',
    });

    if (!confirmed) {
      return;
    }

    try {
      setCreating(true);
      setFeedback('');
      await createManagedUser(createForm);
      setCreateForm(EMPTY_CREATE_FORM);
      setFeedback('User account created successfully.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Unable to create the user.');
    } finally {
      setCreating(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();

    if (!selectedResetUser) {
      setFeedback('Select a user first.');
      return;
    }

    const confirmed = await requestConfirmation({
      title: 'Set a temporary password?',
      message: `The password for ${selectedResetUser.displayName} will be replaced with the new temporary password.`,
      confirmLabel: 'Yes, Update',
      cancelLabel: 'No',
      variant: 'primary',
    });

    if (!confirmed) {
      return;
    }

    try {
      setResetting(true);
      setFeedback('');
      await updateUserRecord(selectedResetUser.id, { password: resetPassword });
      setResetPassword('');
      setFeedback(`Temporary password updated for ${selectedResetUser.displayName}.`);
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : 'Unable to update the password.'
      );
    } finally {
      setResetting(false);
    }
  }

  return (
    <DashboardLayout
      role="admin"
      title="User Management"
      subtitle="Create accounts, supervise role access, and issue password resets without exposing stored credentials."
    >
      <div className="grid-4">
        <StatCard label="Total Users" value={users.length} caption="All configured accounts" />
        <StatCard label="Owner Accounts" value={ownerCount} caption="Business owner logins" />
        <StatCard label="Staff Accounts" value={staffCount} caption="Processing personnel" />
        <StatCard label="Admin Accounts" value={adminCount} caption="Supervisory accounts" />
      </div>

      <div className="split-layout">
        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Create User Account</h3>
              <p className="section-description">
                Use this form to provision staff, owner, or admin access for real deployment or panel testing. Gmail-format addresses are required.
              </p>
            </div>
            <span
              style={{
                padding: '8px 12px',
                borderRadius: '999px',
                background: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: 700,
                fontSize: '0.9rem',
              }}
            >
              Signed in as {currentUser?.role || 'admin'}
            </span>
          </div>

          <form onSubmit={handleCreateUser}>
            <div className="split-layout" style={{ alignItems: 'start' }}>
              <label className="form-field">
                <span>Full Name</span>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, name: event.target.value }))
                  }
                />
              </label>

              <label className="form-field">
                <span>Gmail Address</span>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  placeholder="name@gmail.com"
                />
              </label>
            </div>

            <div className="split-layout" style={{ alignItems: 'start' }}>
              <label className="form-field">
                <span>Role</span>
                <select
                  value={createForm.role}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, role: event.target.value }))
                  }
                >
                  <option value="owner">Owner</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              <label className="form-field">
                <span>{createForm.role === 'owner' ? 'Business Name' : 'Office Name'}</span>
                <input
                  type="text"
                  value={createForm.role === 'owner' ? createForm.businessName : createForm.officeName}
                  onChange={(event) =>
                    setCreateForm((previous) =>
                      createForm.role === 'owner'
                        ? { ...previous, businessName: event.target.value }
                        : { ...previous, officeName: event.target.value }
                    )
                  }
                />
              </label>
            </div>

            <div className="split-layout" style={{ alignItems: 'start' }}>
              <label className="form-field">
                <span>Initial Password</span>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, password: event.target.value }))
                  }
                />
                <div className="table-subtext">{PASSWORD_REQUIREMENTS_TEXT}</div>
              </label>

              <label className="form-field">
                <span>Recovery Answer</span>
                <input
                  type="text"
                  value={createForm.recoveryAnswer}
                  onChange={(event) =>
                    setCreateForm((previous) => ({
                      ...previous,
                      recoveryAnswer: event.target.value,
                    }))
                  }
                />
              </label>
            </div>

            <div className="action-row">
              <button type="submit" className="primary-btn" disabled={creating}>
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </section>

        <section className="section-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-title">Password Reset</h3>
              <p className="section-description">
                For security, actual passwords are hidden. Admin can issue a temporary password here instead.
              </p>
            </div>
            <button type="button" className="secondary-btn" onClick={handleResetSystem}>
              Restore Seed Data
            </button>
          </div>

          <label className="form-field">
            <span>Selected User</span>
            <select
              value={selectedResetUserId || ''}
              onChange={(event) => setSelectedResetUserId(event.target.value || null)}
            >
              <option value="">Select user</option>
              {userRows.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.displayName} ({user.role})
                </option>
              ))}
            </select>
          </label>

          <form onSubmit={handleResetPassword}>
            <label className="form-field">
              <span>Temporary Password</span>
              <input
                type="password"
                value={resetPassword}
                onChange={(event) => setResetPassword(event.target.value)}
                placeholder="Enter a new temporary password"
              />
              <div className="table-subtext">{PASSWORD_REQUIREMENTS_TEXT}</div>
            </label>

            <div className="detail-stack">
              <div className="detail-item">
                <span>Account</span>
                <strong>{selectedResetUser?.displayName || 'No user selected'}</strong>
              </div>
              <div className="detail-item">
                <span>Email</span>
                <strong>{selectedResetUser?.email || '—'}</strong>
              </div>
              <div className="detail-item">
                <span>Role</span>
                <strong>{selectedResetUser?.role || '—'}</strong>
              </div>
            </div>

            <div className="action-row" style={{ marginTop: '12px' }}>
              <button type="submit" className="primary-btn" disabled={resetting}>
                {resetting ? 'Updating...' : 'Set Temporary Password'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="section-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-title">Configured Users</h3>
            <p className="section-description">
              Search, filter, and review the accounts currently configured in the system.
            </p>
          </div>

          <div className="action-row compact">
            <Link className="secondary-btn" to="/admin/reports">
              Open Reports
            </Link>
          </div>
        </div>

        {feedback ? (
          <div
            style={{
              marginTop: '12px',
              padding: '12px 14px',
              borderRadius: '12px',
              background: '#f8fafc',
              fontWeight: 600,
            }}
          >
            {feedback}
          </div>
        ) : null}

        <div
          style={{
            marginTop: '16px',
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              padding: '8px 12px',
              borderRadius: '999px',
              background: '#eff6ff',
              color: '#1d4ed8',
              fontWeight: 700,
              fontSize: '0.9rem',
            }}
          >
            Data Source: {dataMode === 'api' ? 'Shared Server' : 'Local Device'}
          </span>
          <span
            style={{
              padding: '8px 12px',
              borderRadius: '999px',
              background: '#f8fafc',
              color: '#334155',
              fontWeight: 700,
              fontSize: '0.9rem',
            }}
          >
            Visible Users: {filteredUsers.length}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr',
            gap: '12px',
            marginTop: '16px',
            marginBottom: '16px',
          }}
        >
          <input
            type="text"
            placeholder="Search by name, email, role, office, or business"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="All">All Roles</option>
            <option value="owner">Owner</option>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        {filteredUsers.length === 0 ? (
          <EmptyState title="No matching users" description="Try changing the search text or selected role." />
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Office / Business</th>
                  <th>Owned Applications</th>
                  <th>Approved</th>
                  <th>Active Queue</th>
                  <th>Password Access</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.displayName}</strong>
                    </td>
                    <td>{safeValue(user.email)}</td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          padding: '6px 10px',
                          borderRadius: '999px',
                          background:
                            user.role === 'admin'
                              ? '#ede9fe'
                              : user.role === 'staff'
                              ? '#eff6ff'
                              : '#f0fdf4',
                          color:
                            user.role === 'admin'
                              ? '#6d28d9'
                              : user.role === 'staff'
                              ? '#1d4ed8'
                              : '#166534',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          textTransform: 'capitalize',
                        }}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td>{safeValue(user.officeOrBusiness)}</td>
                    <td>{user.applicationCount}</td>
                    <td>{user.approvedCount}</td>
                    <td>{user.activeQueueCount}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => setSelectedResetUserId(user.id)}
                      >
                        Set Temp Password
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {confirmationDialog}
    </DashboardLayout>
  );
}
