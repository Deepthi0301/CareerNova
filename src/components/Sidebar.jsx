import { Link, useLocation } from 'react-router-dom'
import {
  Zap, LayoutDashboard, FileText, Briefcase, Users, MessageSquare,
  TrendingUp, ChevronLeft, ChevronRight,
  User, LogOut, GraduationCap, ClipboardList
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_SECTIONS = [
  {
    label: 'Main',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
      { icon: User, label: 'My Profile', path: '/profile' },
    ],
  },
  {
    label: 'AI Tools',
    items: [
      { icon: FileText, label: 'Resume & CV Builder', path: '/dashboard/cv-builder' },
      { icon: GraduationCap, label: 'Internship Matching', path: '/dashboard/internships' },
      { icon: Briefcase, label: 'Job Matching', path: '/dashboard/jobs' },
      { icon: TrendingUp, label: 'Skill Gap Analysis', path: '/dashboard/skills' },
      { icon: Users, label: 'Interview Prep', path: '/dashboard/interview' },
      { icon: MessageSquare, label: 'AI Mentor', path: '/dashboard/mentor' },
    ],
  },
  {
    label: 'My Activity',
    items: [
      { icon: ClipboardList, label: 'My Applications', path: '/dashboard/applications' },
    ],
  },
]

export default function Sidebar({ collapsed, onToggle }) {
  const location = useLocation()
  const { user, logout } = useAuth()
  const initials = user?.full_name
    ? user.full_name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : (user?.email ? user.email[0].toUpperCase() : '?')

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-white border-r border-gray-100 flex flex-col z-40 transition-all duration-300 shadow-sm ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-100 flex-shrink-0">
        {!collapsed && (
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-lg flex items-center justify-center">
              <Zap size={14} className="text-white" />
            </div>
            <div>
              <span className="font-bold text-gray-900 text-sm block leading-tight">Career</span>
              <span className="font-bold text-purple-600 text-sm block leading-tight">Nova</span>
            </div>
          </Link>
        )}
        {collapsed && (
          <div className="w-7 h-7 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-lg flex items-center justify-center mx-auto">
            <Zap size={14} className="text-white" />
          </div>
        )}
        {!collapsed && (
          <button
            onClick={onToggle}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {/* Collapsed toggle */}
      {collapsed && (
        <button
          onClick={onToggle}
          className="absolute -right-3 top-20 bg-white border border-gray-200 rounded-full p-1 shadow-sm text-gray-400 hover:text-purple-600 transition"
        >
          <ChevronRight size={12} />
        </button>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-6">
        {NAV_SECTIONS.map(section => (
          <div key={section.label}>
            {!collapsed && (
              <p className="px-3 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {section.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map(item => {
                const Icon = item.icon
                const active = location.pathname === item.path
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      title={collapsed ? item.label : ''}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                        active
                          ? 'bg-purple-50 text-purple-700'
                          : 'text-gray-600 hover:bg-purple-50 hover:text-purple-700'
                      } ${collapsed ? 'justify-center' : ''}`}
                    >
                      <Icon size={18} className="flex-shrink-0" />
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom: profile */}
      <div className="border-t border-gray-100 p-3 flex-shrink-0">
        {!collapsed ? (
          <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer transition">
            <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">{initials}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{user?.full_name || 'Loading…'}</p>
              <p className="text-xs text-gray-500 truncate">{user?.email || ''}</p>
            </div>
            <button onClick={logout} title="Sign out" className="p-1 rounded text-gray-400 hover:text-red-500 transition">
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <div className="flex justify-center">
            <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center cursor-pointer" title={user?.full_name || ''}>
              <span className="text-white text-xs font-bold">{initials}</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
