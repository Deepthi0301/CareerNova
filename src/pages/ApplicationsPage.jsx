/**
 * ApplicationsPage.jsx – My Applications
 * Shows all internship and job applications submitted by the logged-in user.
 */
import { useState, useEffect } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import { applicationsApi } from '../services/api'
import {
  ClipboardList, Briefcase, GraduationCap, Loader,
  AlertCircle, Trash2, ChevronDown
} from 'lucide-react'

const STATUS_COLORS = {
  Applied:   'bg-blue-50 text-blue-700 border-blue-200',
  Interview: 'bg-purple-50 text-purple-700 border-purple-200',
  Offered:   'bg-green-50 text-green-700 border-green-200',
  Rejected:  'bg-red-50 text-red-600 border-red-200',
  Withdrawn: 'bg-gray-100 text-gray-500 border-gray-200',
}

const STATUS_OPTIONS = ['Applied', 'Interview', 'Offered', 'Rejected', 'Withdrawn']
const FILTERS = ['All', 'Applied', 'Interview', 'Offered', 'Rejected']

function StatusDropdown({ currentStatus, onUpdate }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${STATUS_COLORS[currentStatus] || STATUS_COLORS.Applied}`}
      >
        {currentStatus}
        <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-[130px] overflow-hidden">
          {STATUS_OPTIONS.map(s => (
            <button
              key={s}
              onClick={() => { onUpdate(s); setOpen(false) }}
              className="w-full text-left text-xs px-3 py-2 hover:bg-gray-50 transition"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ApplicationsPage() {
  const [apps, setApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [withdrawingId, setWithdrawingId] = useState(null)

  const load = async () => {
    setLoading(true); setError('')
    try {
      const data = await applicationsApi.list()
      setApps(data)
    } catch (e) {
      setError(e.message || 'Failed to load applications')
    } finally {
      setLoading(false)
    }
  }

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => { load() }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleUpdateStatus = async (id, status) => {
    try {
      await applicationsApi.updateStatus(id, status)
      setApps(prev => prev.map(a => a.id === id ? { ...a, status } : a))
    } catch (e) {
      alert(e.message || 'Failed to update status')
    }
  }

  const handleWithdraw = async (id) => {
    if (!window.confirm('Withdraw this application?')) return
    setWithdrawingId(id)
    try {
      await applicationsApi.withdraw(id)
      setApps(prev => prev.filter(a => a.id !== id))
    } catch (e) {
      alert(e.message || 'Failed to withdraw')
    } finally {
      setWithdrawingId(null)
    }
  }

  const filtered = filter === 'All' ? apps : apps.filter(a => a.status === filter)

  const formatDate = (iso) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <DashboardLayout
      title="My Applications"
      subtitle="Track all your internship and job applications in one place"
    >
      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs font-semibold px-3.5 py-1.5 rounded-full border transition ${
              filter === f
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-purple-700'
            }`}
          >
            {f}
            {f === 'All' ? ` (${apps.length})` : ` (${apps.filter(a => a.status === f).length})`}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center justify-center h-48">
          <Loader size={28} className="animate-spin text-purple-600" />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-4 mb-4">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-16 text-center text-gray-400">
          <ClipboardList size={42} className="mx-auto mb-4 opacity-25" />
          <p className="text-sm font-semibold text-gray-600">
            {filter === 'All' ? 'No applications yet.' : `No ${filter} applications.`}
          </p>
          {filter === 'All' && (
            <p className="text-xs text-gray-400 mt-1">
              Browse{' '}
              <a href="/dashboard/internships" className="underline text-purple-600 font-semibold">Internships</a>
              {' '}or{' '}
              <a href="/dashboard/jobs" className="underline text-purple-600 font-semibold">Jobs</a>
              {' '}and click Apply Now to get started.
            </p>
          )}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3">Role & Company</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3 hidden md:table-cell">Type</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3 hidden lg:table-cell">Location</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3 hidden sm:table-cell">Applied</th>
                <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Status</th>
                <th className="text-right text-xs font-semibold text-gray-500 px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(app => (
                <tr key={app.id} className="hover:bg-gray-50 transition">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        app.listing_type === 'internship' ? 'bg-purple-50' : 'bg-blue-50'
                      }`}>
                        {app.listing_type === 'internship'
                          ? <GraduationCap size={15} className="text-purple-600" />
                          : <Briefcase size={15} className="text-blue-600" />
                        }
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm leading-tight">{app.title}</p>
                        <p className="text-xs text-gray-500">{app.company}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                      app.listing_type === 'internship'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {app.listing_type === 'internship' ? 'Internship' : 'Job'}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-xs text-gray-500 hidden lg:table-cell">
                    {app.location || '—'}
                  </td>
                  <td className="px-4 py-4 text-xs text-gray-500 hidden sm:table-cell">
                    {formatDate(app.applied_at)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusDropdown
                      currentStatus={app.status}
                      onUpdate={(s) => handleUpdateStatus(app.id, s)}
                    />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => handleWithdraw(app.id)}
                      disabled={withdrawingId === app.id}
                      title="Withdraw application"
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition disabled:opacity-50"
                    >
                      {withdrawingId === app.id
                        ? <Loader size={14} className="animate-spin" />
                        : <Trash2 size={14} />
                      }
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  )
}
