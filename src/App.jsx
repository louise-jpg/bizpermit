import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainPage from './pages/MainPage';
import Login from './pages/Login';
import OwnerDashboard from './pages/OwnerDashboard';
import NewApplication from './pages/NewApplication';
import OwnerReports from './pages/OwnerReports';
import StaffDashboard from './pages/StaffDashboard';
import StaffApplications from './pages/StaffApplications';
import StaffContentManager from './pages/StaffContentManager';
import StaffReports from './pages/StaffReports';
import StaffDownloads from './pages/StaffDownloads';
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminReports from './pages/AdminReports';
import AdminDownloads from './pages/AdminDownloads';
import RequirementsAndFees from './pages/RequirementsAndFees';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/login" element={<Login />} />

          <Route
            path="/owner"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <OwnerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/new-application"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <NewApplication />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/reports"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <OwnerReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/requirements-fees"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <RequirementsAndFees />
              </ProtectedRoute>
            }
          />

          <Route
            path="/staff"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/applications"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffApplications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/content"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffContentManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/reports"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/downloads"
            element={
              <ProtectedRoute allowedRoles={['staff']}>
                <StaffDownloads />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/downloads"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDownloads />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
