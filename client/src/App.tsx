import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { TimetablePage } from '@/pages/TimetablePage';
import { ChatPage } from '@/pages/ChatPage';
import { SuggestionsPage } from '@/pages/SuggestionsPage';
import { ComplaintsPage } from '@/pages/ComplaintsPage';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/timetable" element={<TimetablePage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/suggestions" element={<SuggestionsPage />} />
            <Route path="/complaints" element={<ComplaintsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
