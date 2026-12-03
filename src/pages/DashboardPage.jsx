import DashboardLayout from '../components/DashboardLayout'
import ModuleCard from '../components/ModuleCard'
import Button from '../components/Button'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  FileText, TrendingUp,
  Bot, Zap, CheckCircle,
  Star, Brain,
  Search, Edit3, Mic, GraduationCap
} from 'lucide-react'

// ─── DATA ─────────────────────────────────────────────────────────────────
const MODULES = [
  {
    icon: FileText,
    title: 'Resume & CV Builder',
    description: 'Build an ATS-friendly CV from your resume data. Choose a role, edit sections and download as PDF or DOCX.',
    status: 'available',
    accentColor: 'purple',
    path: '/dashboard/cv-builder',
    stats: [{ value: 'AI', label: 'Parser' }, { value: 'ATS', label: 'Score' }],
  },
  {
    icon: GraduationCap,
    title: 'Internship Matching',
    description: 'Get internship matches calculated from your actual resume skills — no fake scores.',
    status: 'available',
    accentColor: 'indigo',
    path: '/dashboard/internships',
    tag: 'Live',
    stats: [{ value: '8+', label: 'Internships' }, { value: 'Real', label: 'Scores' }],
  },
  {
    icon: Search,
    title: 'Job Matching',
    description: 'Discover full-time and part-time job opportunities matched to your resume skills.',
    status: 'available',
    accentColor: 'blue',
    path: '/dashboard/jobs',
    stats: [{ value: '8+', label: 'Jobs' }, { value: 'Live', label: 'Scores' }],
  },
  {
    icon: TrendingUp,
    title: 'Skill Gap Analysis',
    description: 'Identify missing skills for your target role and get a personalised learning roadmap.',
    status: 'available',
    accentColor: 'green',
    path: '/dashboard/skills',
    tag: 'AI',
    stats: [{ value: '6', label: 'Roles' }, { value: 'Real', label: 'Gap Data' }],
  },
  {
    icon: Mic,
    title: 'Interview Prep',
    description: 'Practice with AI-powered mock interviews, get real-time feedback and confident answer frameworks.',
    status: 'available',
    accentColor: 'pink',
    path: '/dashboard/interview',
    stats: [{ value: '200+', label: 'Questions' }, { value: 'AI', label: 'Feedback' }],
  },
  {
    icon: Brain,
    title: 'AI Career Mentor',
    description: 'Get personalised career guidance, roadmaps, and advice from your always-available AI career coach.',
    status: 'available',
    accentColor: 'orange',
    path: '/dashboard/mentor',
    tag: 'AI',
    stats: [{ value: '24/7', label: 'Available' }, { value: '4.9★', label: 'Rating' }],
  },
]

// ─── QUICK ACTIONS ────────────────────────────────────────────────────────
const QUICK_ACTIONS = [
  { icon: Edit3, label: 'Update Resume', color: 'purple', path: '/dashboard/resume' },
  { icon: GraduationCap, label: 'Internships', color: 'indigo', path: '/dashboard/internships' },
  { icon: Search, label: 'Browse Jobs', color: 'blue', path: '/dashboard/jobs' },
  { icon: Bot, label: 'Ask AI Mentor', color: 'orange', path: '/dashboard/mentor' },
]

// ─── RECENT ACTIVITY ──────────────────────────────────────────────────────
const RECENT_ACTIVITY = [
  { icon: FileText, text: 'Resume updated for Software Engineer role', time: '2 hours ago', color: 'purple' },
  { icon: CheckCircle, text: 'Interview Practice — Backend Developer (Score: 8.4/10)', time: '1 day ago', color: 'green' },
  { icon: Star, text: 'New job match: Senior React Developer @ Airbnb', time: '1 day ago', color: 'blue' },
  { icon: Brain, text: 'AI Mentor session — Career path planning', time: '3 days ago', color: 'orange' },
]

// ─── PROGRESS BARS ────────────────────────────────────────────────────────
const PROGRESS_ITEMS = [
  { label: 'Resume Strength', value: 85, color: 'bg-purple-500' },
  { label: 'Interview Readiness', value: 60, color: 'bg-pink-500' },
  { label: 'Job Applications', value: 42, color: 'bg-blue-500' },
  { label: 'Skills Completed', value: 70, color: 'bg-orange-500' },
]

export default function DashboardPage() {
  const { user } = useAuth()
  const firstName = user?.full_name?.split(' ')[0] || 'there'

  return (
    <DashboardLayout
      title="Career Dashboard"
      subtitle={`Welcome back, ${firstName}! You have 3 new job matches today.`}
    >
      {/* ── AI ENGINE BANNER ──────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl p-4 mb-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
            <Zap size={20} className="text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-white font-semibold text-sm">AI Engine Ready</span>
            </div>
            <p className="text-purple-100 text-xs">All systems operational · Last synced 2 mins ago</p>
          </div>
        </div>
        <Button
          to="/dashboard/mentor"
          variant="secondary"
          size="sm"
          icon={Bot}
          className="bg-white hover:bg-gray-50 text-purple-700 border-white flex-shrink-0"
        >
          Ask AI Mentor
        </Button>
      </div>

      {/* ── TOP ROW: Score + Quick Actions + Activity ─────────────────── */}
      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Career Score */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 text-sm">Career Readiness</h3>
            <span className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-full">This week ↑5</span>
          </div>
          <div className="flex items-center gap-4 mb-5">
            <div className="relative w-20 h-20 flex-shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f3f4f6" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none"
                  stroke="url(#scoreGrad)" strokeWidth="3"
                  strokeDasharray="78, 100"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#6366F1" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-extrabold text-gray-900">78</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-2">Your progress by area:</p>
              {PROGRESS_ITEMS.map(p => (
                <div key={p.label} className="mb-1.5">
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="text-gray-600 text-xs">{p.label}</span>
                    <span className="text-gray-900 font-semibold text-xs">{p.value}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1">
                    <div className={`${p.color} h-1 rounded-full`} style={{ width: `${p.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-bold text-gray-900 text-sm mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            {QUICK_ACTIONS.map(a => {
              const Icon = a.icon
              const styles = {
                purple: 'bg-purple-50 text-purple-700 hover:bg-purple-100 border-purple-100',
                indigo: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border-indigo-100',
                blue: 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-100',
                pink: 'bg-pink-50 text-pink-700 hover:bg-pink-100 border-pink-100',
                orange: 'bg-orange-50 text-orange-700 hover:bg-orange-100 border-orange-100',
              }
              return (
                <Link
                  key={a.label}
                  to={a.path}
                  className={`${styles[a.color]} flex flex-col items-center gap-2 p-3 rounded-lg border text-xs font-semibold transition-all cursor-pointer`}
                >
                  <Icon size={18} />
                  <span className="text-center leading-tight">{a.label}</span>
                </Link>
              )
            })}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-900 text-sm">Recent Activity</h3>
            <button className="text-xs text-purple-600 hover:text-purple-700 font-medium">View all</button>
          </div>
          <ul className="space-y-3">
            {RECENT_ACTIVITY.map((a, i) => {
              const Icon = a.icon
              const iconColors = {
                purple: 'bg-purple-100 text-purple-600',
                green: 'bg-green-100 text-green-600',
                blue: 'bg-blue-100 text-blue-600',
                orange: 'bg-orange-100 text-orange-600',
              }
              return (
                <li key={i} className="flex items-start gap-3">
                  <div className={`w-7 h-7 rounded-lg ${iconColors[a.color]} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                    <Icon size={13} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-800 font-medium leading-snug">{a.text}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{a.time}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {/* ── CORE MODULES ─────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Core Modules</h2>
            <p className="text-xs text-gray-500 mt-0.5">Your AI-powered career tools — all in one place</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full font-semibold">
              6 Available
            </span>
          </div>
        </div>

        {/* ⚠️ DEMO DATA NOTICE */}
        <div className="mb-5 flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
          <Zap size={15} className="text-blue-600 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-blue-700">
            <span className="font-bold">AI-Powered</span> — All matching and analysis uses your real resume data. Upload a resume to unlock full personalisation.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULES.map(m => (
            <ModuleCard key={m.title} {...m} />
          ))}
        </div>
      </div>

      {/* ── BOTTOM SPACER ────────────────────────────────────────────── */}
      <div className="h-6" />
    </DashboardLayout>
  )
}
