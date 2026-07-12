import { Navigate } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { ROLE_HOME } from "../utils/appUtils";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { currentUser, loading } = useAppContext();

  if (loading) {
    return (
      <div className="page-loader">
        <div className="loader-card">
          <h2>Loading BizPermit Tracker</h2>
          <p>Please wait while the dashboard data is prepared.</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={ROLE_HOME[currentUser.role]} replace />;
  }

  return children;
}
