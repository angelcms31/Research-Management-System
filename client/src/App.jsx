// Route table. Everything inside <Shell> requires a signed-in user and is role-checked there (and again by the server).
import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Layout.jsx';
import { useUser } from './api/hooks.jsx';
import { isContributor } from '../../shared/perm.js';
import { ChangePassword, ForgotPassword, Login } from './pages/Login.jsx';

// Each screen is downloaded when it is first opened. Login stays in the first download.
const Privacy = lazy(() => import('./pages/Privacy.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const MySubmissions = lazy(() => import('./pages/MySubmissions.jsx'));
const RecordsRoute = lazy(() => import('./pages/Records.jsx'));
const RecordFormPage = lazy(() => import('./pages/Records.jsx').then((m) => ({ default: m.RecordFormPage })));
const RecordDetail = lazy(() => import('./pages/RecordDetail.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Archive = lazy(() => import('./pages/Archive.jsx'));
const Repository = lazy(() => import('./pages/Repository.jsx'));
const Maintenance = lazy(() => import('./pages/Maintenance.jsx'));
const Courses = lazy(() => import('./pages/Courses.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

// Faculty / Student / Employee land on their submission-status page instead of the analytics dashboard.
const DashboardRoute = () => (isContributor(useUser()) ? <MySubmissions /> : <Dashboard />);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/change-password" element={<ChangePassword />} />
      <Route path="/privacy" element={<Suspense fallback={null}><Privacy /></Suspense>} />
      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardRoute />} />
        <Route path="/records/:type" element={<RecordsRoute />} />
        <Route path="/records/:type/new" element={<RecordFormPage />} />
        <Route path="/records/:type/:id" element={<RecordDetail />} />
        <Route path="/records/:type/:id/edit" element={<RecordFormPage />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/reports/:id" element={<Reports />} />
        <Route path="/repository" element={<Repository />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/archive" element={<Archive />} />
        <Route path="/maintenance" element={<Maintenance />} />
        <Route path="/maintenance/:entity" element={<Maintenance />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/:section" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
