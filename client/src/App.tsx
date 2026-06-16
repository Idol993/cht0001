import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import EventListPage from './pages/EventListPage';
import EventDetailPage from './pages/EventDetailPage';
import CreateEventPage from './pages/CreateEventPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import MyEventsPage from './pages/MyEventsPage';
import EventManagePage from './pages/EventManagePage';
import ProfilePage from './pages/ProfilePage';
import UserProfilePage from './pages/UserProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminEventsPage from './pages/admin/AdminEventsPage';
import AdminConfigPage from './pages/admin/AdminConfigPage';
import CheckinPage from './pages/CheckinPage';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/checkin/:id" element={<CheckinPage />} />
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="events" element={<EventListPage />} />
        <Route path="events/:id" element={<EventDetailPage />} />
        <Route path="events/new" element={<ProtectedRoute><CreateEventPage /></ProtectedRoute>} />
        <Route path="events/:id/edit" element={<ProtectedRoute><CreateEventPage /></ProtectedRoute>} />
        <Route path="events/:id/manage" element={<ProtectedRoute><EventManagePage /></ProtectedRoute>} />
        <Route path="my/registrations" element={<ProtectedRoute><MyRegistrationsPage /></ProtectedRoute>} />
        <Route path="my/events" element={<ProtectedRoute><MyEventsPage /></ProtectedRoute>} />
        <Route path="my/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="my/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="users/:id" element={<UserProfilePage />} />
        <Route path="admin" element={<ProtectedRoute roles={['admin']}><AdminDashboardPage /></ProtectedRoute>} />
        <Route path="admin/users" element={<ProtectedRoute roles={['admin']}><AdminUsersPage /></ProtectedRoute>} />
        <Route path="admin/events" element={<ProtectedRoute roles={['admin']}><AdminEventsPage /></ProtectedRoute>} />
        <Route path="admin/config" element={<ProtectedRoute roles={['admin']}><AdminConfigPage /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
