import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import LandingPage from './pages/LandingPage'
import DashboardPage from './pages/DashboardPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import JobsPage from './pages/JobsPage'
import SkillsPage from './pages/SkillsPage'
import InternshipsPage from './pages/InternshipsPage'
import MentorPage from './pages/MentorPage'
import InterviewPage from './pages/InterviewPage'
import CVBuilderPage from './pages/CVBuilderPage'
import ApplicationsPage from './pages/ApplicationsPage'

function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
    </div>
  )
  return user ? children : <Navigate to="/login" replace />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
      <Route path="/dashboard/resume" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
      <Route path="/dashboard/cv-builder" element={<PrivateRoute><CVBuilderPage /></PrivateRoute>} />
      <Route path="/dashboard/internships" element={<PrivateRoute><InternshipsPage /></PrivateRoute>} />
      <Route path="/dashboard/jobs" element={<PrivateRoute><JobsPage /></PrivateRoute>} />
      <Route path="/dashboard/skills" element={<PrivateRoute><SkillsPage /></PrivateRoute>} />
      <Route path="/dashboard/interview" element={<PrivateRoute><InterviewPage /></PrivateRoute>} />
      <Route path="/dashboard/mentor" element={<PrivateRoute><MentorPage /></PrivateRoute>} />
      <Route path="/profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
      <Route path="/dashboard/applications" element={<PrivateRoute><ApplicationsPage /></PrivateRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
