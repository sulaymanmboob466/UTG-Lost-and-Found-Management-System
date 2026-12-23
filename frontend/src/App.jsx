import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { GuestOnlyRoute, ProtectedRoute, RoleRoute } from './components/RouteGuards.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import ItemDetailPage from './pages/ItemDetailPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OfficerDashboardPage from './pages/OfficerDashboardPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReportItemPage from './pages/ReportItemPage.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';
import VerifyEmailPage from './pages/VerifyEmailPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path="/items/new" element={<ReportItemPage />} />
              <Route path="/items/:id" element={<ItemDetailPage />} />
              <Route path="/items/:id/edit" element={<ReportItemPage />} />

              <Route element={<RoleRoute allowedRoles={['student']} />}>
                <Route path="/student" element={<StudentDashboardPage />} />
              </Route>

              <Route element={<RoleRoute allowedRoles={['faculty_officer']} />}>
                <Route path="/officer" element={<OfficerDashboardPage />} />
              </Route>

              <Route element={<RoleRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}
