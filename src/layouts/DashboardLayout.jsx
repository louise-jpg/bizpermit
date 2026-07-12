import { NavLink, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { useConfirmation } from '../components/ConfirmModal';

const navigationByRole = {
  owner: [
    { label: 'Dashboard', to: '/owner' },
    { label: 'New Application', to: '/owner/new-application' },
    { label: 'Requirements & Fees', to: '/owner/requirements-fees' },
    { label: 'Reports', to: '/owner/reports' },
  ],
  staff: [
    { label: 'Dashboard', to: '/staff' },
    { label: 'Applications', to: '/staff/applications' },
    { label: 'Requirements & Fees', to: '/staff/content' },
    { label: 'Reports', to: '/staff/reports' },
    { label: 'Downloads', to: '/staff/downloads' },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin' },
    { label: 'Users', to: '/admin/users' },
    { label: 'Reports', to: '/admin/reports' },
    { label: 'Downloads', to: '/admin/downloads' },
  ],
};

const roleLabels = {
  owner: 'Business Owner',
  staff: 'Staff',
  admin: 'Administrator',
};

export default function DashboardLayout({ role, title, subtitle, children }) {
  const navigate = useNavigate();
  const { logout } = useAppContext();
  const { requestConfirmation, confirmationDialog } = useConfirmation();

  const navItems = navigationByRole[role] || [];

  async function handleLogout() {
    const confirmed = await requestConfirmation({
      title: 'Log out of BizPermit?',
      message: 'You will be signed out of the current workspace.',
      confirmLabel: 'Yes, Log Out',
      cancelLabel: 'No',
      variant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    if (typeof logout === 'function') {
      logout();
    }
    navigate('/login', { replace: true });
  }

  return (
    <>
      <div className="dashboard-shell">
        <aside className="sidebar">
          <div className="sidebar-top">
            <div>
              <h1 className="sidebar-title">BizPermit</h1>
              <div className="sidebar-subtitle">San Juan, La Union</div>
            </div>

            <div className="role-pill">{roleLabels[role] || 'User Portal'}</div>

            <p className="mode-help">
              Manage applications, review requirements, and monitor permit processing.
            </p>

            <nav className="sidebar-nav">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === `/${role}`}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="sidebar-footer sidebar-footer-simple">
            <button
              type="button"
              className="secondary-btn full-width logout-btn"
              onClick={handleLogout}
            >
              Log Out
            </button>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div>
              <h2 className="topbar-title">{title}</h2>
              {subtitle ? <p className="topbar-subtitle">{subtitle}</p> : null}
            </div>
          </header>

          <section className="content-area">{children}</section>
        </main>
      </div>
      {confirmationDialog}
    </>
  );
}
