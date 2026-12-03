/**
 * CVBuilderPage.jsx – Resume & CV Builder
 * Uses saved profile data to generate ATS-friendly CV.
 * Allows target role selection, section toggles, text preview, PDF + DOCX download.
 */
import { useState, useEffect } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import { cvApi } from '../services/api'
import { FileText, Download, Eye, AlertCircle, Loader, CheckCircle } from 'lucide-react'

const ROLES = [
  'Software Engineer', 'Frontend Developer', 'Backend Developer', 'Full Stack Developer',
  'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer',
  'Data Analyst', 'Cloud Engineer', 'Product Manager'
]

export default function CVBuilderPage() {
  const [preview, setPreview] = useState(null)
  const [cvText, setCvText] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState('')
  const [error, setError] = useState('')
  const [showText, setShowText] = useState(false)
  const [sections, setSections] = useState({
    include_summary: true,
    include_skills: true,
    include_experience: true,
    include_education: true,
    include_projects: true,
    include_certifications: true,
  })

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setLoading(true)
    setError('')
    cvApi.preview(targetRole)
      .then(d => setPreview(d))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [targetRole])
  /* eslint-enable react-hooks/set-state-in-effect */

  const loadTextPreview = async () => {
    setShowText(true)
    try {
      const d = await cvApi.text(targetRole, sections)
      setCvText(d.text)
    } catch (e) { setError(e.message) }
  }

  const download = async (format) => {
    setDownloading(format)
    setError('')
    try {
      const payload = { target_role: targetRole, ...sections }
      if (format === 'pdf') await cvApi.downloadPdf(payload)
      else await cvApi.downloadDocx(payload)
    } catch (e) { setError(e.message) }
    finally { setDownloading('') }
  }

  return (
    <DashboardLayout title="Resume & CV Builder" subtitle="Generate an ATS-friendly CV from your profile data">
      {error && (
        <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-xs">
          <AlertCircle size={14} /> {error}
          <button onClick={() => setError('')} className="ml-auto font-bold">×</button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader size={28} className="animate-spin text-purple-500" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left: settings */}
          <div className="lg:col-span-1 space-y-5">
            {/* Completeness */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-gray-900 text-sm">Profile Completeness</h3>
                <span className={`text-xs font-bold ${(preview?.completeness || 0) >= 70 ? 'text-green-600' : 'text-amber-600'}`}>
                  {preview?.completeness || 0}%
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2 mb-3">
                <div className="bg-purple-500 h-2 rounded-full" style={{ width: `${preview?.completeness || 0}%` }} />
              </div>
              {(preview?.ats_tips?.length || 0) > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-600 mb-1.5">ATS Tips:</p>
                  <ul className="space-y-1">
                    {preview.ats_tips.map((t, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-gray-600">
                        <AlertCircle size={11} className="text-amber-500 flex-shrink-0 mt-0.5" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(preview?.completeness || 0) >= 70 && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-green-700">
                  <CheckCircle size={13} /> Profile looks great for CV generation!
                </div>
              )}
            </div>

            {/* Target role */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <h3 className="font-bold text-gray-900 text-sm mb-2">Target Role</h3>
              <select
                value={targetRole}
                onChange={e => setTargetRole(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              >
                <option value="">Select a role…</option>
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <input
                value={targetRole}
                onChange={e => setTargetRole(e.target.value)}
                placeholder="Or type a custom role…"
                className="mt-2 w-full border border-gray-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>

            {/* CV Sections */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <h3 className="font-bold text-gray-900 text-sm mb-3">CV Sections</h3>
              <div className="space-y-2">
                {Object.entries(sections).map(([key, val]) => {
                  const label = key.replace('include_', '').replace(/_/g, ' ')
                  const capitalized = label.charAt(0).toUpperCase() + label.slice(1)
                  return (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={e => setSections(s => ({ ...s, [key]: e.target.checked }))}
                        className="accent-purple-600"
                      />
                      <span className="text-sm text-gray-700">{capitalized}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Download buttons */}
            <div className="space-y-2">
              <button
                onClick={() => download('pdf')}
                disabled={!!downloading}
                className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-purple-700 disabled:opacity-60 transition"
              >
                {downloading === 'pdf' ? <Loader size={14} className="animate-spin" /> : <Download size={14} />}
                Download PDF
              </button>
              <button
                onClick={() => download('docx')}
                disabled={!!downloading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {downloading === 'docx' ? <Loader size={14} className="animate-spin" /> : <Download size={14} />}
                Download DOCX
              </button>
              <button
                onClick={loadTextPreview}
                className="w-full flex items-center justify-center gap-2 bg-white border border-gray-300 text-gray-700 text-sm font-semibold py-2.5 rounded-xl hover:bg-gray-50 transition"
              >
                <Eye size={14} />
                Preview CV Text
              </button>
            </div>
          </div>

          {/* Right: profile data preview + text preview */}
          <div className="lg:col-span-2 space-y-5">
            {/* Profile snapshot */}
            {preview && (
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <h3 className="font-bold text-gray-900 text-sm mb-4 flex items-center gap-2">
                  <FileText size={16} className="text-purple-600" />
                  Your CV Data
                </h3>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div><span className="text-gray-500">Name:</span> <span className="font-semibold">{preview.name || '—'}</span></div>
                  <div><span className="text-gray-500">Email:</span> <span className="font-semibold">{preview.email || '—'}</span></div>
                  <div><span className="text-gray-500">Phone:</span> <span className="font-semibold">{preview.phone || '—'}</span></div>
                  <div><span className="text-gray-500">Location:</span> <span className="font-semibold">{preview.location || '—'}</span></div>
                  <div><span className="text-gray-500">LinkedIn:</span> <span className="font-semibold truncate">{preview.linkedin_url || '—'}</span></div>
                  <div><span className="text-gray-500">GitHub:</span> <span className="font-semibold truncate">{preview.github_url || '—'}</span></div>
                </div>

                {!preview.name && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <AlertCircle size={13} />
                    Your profile is empty. Go to{' '}
                    <a href="/profile" className="underline font-semibold">My Profile</a>
                    {' '}to add your details, or upload a resume to auto-fill.
                  </div>
                )}

                {(preview.skills?.length || 0) > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-500 mb-1">Skills ({preview.skills.length}):</p>
                    <div className="flex flex-wrap gap-1">
                      {preview.skills.slice(0, 20).map(s => (
                        <span key={s} className="text-xs bg-purple-50 text-purple-700 border border-purple-100 px-2 py-0.5 rounded">{s}</span>
                      ))}
                      {preview.skills.length > 20 && (
                        <span className="text-xs text-gray-400">+{preview.skills.length - 20} more</span>
                      )}
                    </div>
                  </div>
                )}

                {(preview.education?.length || 0) > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-500 mb-1">Education ({preview.education.length}):</p>
                    {preview.education.slice(0, 2).map((e, i) => (
                      <p key={i} className="text-xs text-gray-700">
                        • {e.degree}{e.field ? ` in ${e.field}` : ''} — {e.institution}
                      </p>
                    ))}
                  </div>
                )}

                {(preview.experience?.length || 0) > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-500 mb-1">Experience ({preview.experience.length} roles):</p>
                    {preview.experience.slice(0, 2).map((e, i) => (
                      <p key={i} className="text-xs text-gray-700">• {e.title} at {e.company}</p>
                    ))}
                  </div>
                )}

                {(preview.projects?.length || 0) > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-500 mb-1">Projects ({preview.projects.length}):</p>
                    {preview.projects.slice(0, 3).map((p, i) => (
                      <p key={i} className="text-xs text-gray-700">• {p.name}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Text preview */}
            {showText && cvText && (
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-900 text-sm">CV Preview</h3>
                  <button onClick={() => setShowText(false)} className="text-xs text-gray-400 hover:text-gray-600">Hide</button>
                </div>
                <pre className="text-xs text-gray-800 font-mono whitespace-pre-wrap leading-relaxed bg-gray-50 border border-gray-100 rounded-lg p-4 max-h-96 overflow-y-auto">
                  {cvText}
                </pre>
              </div>
            )}

            {showText && !cvText && (
              <div className="flex justify-center py-8">
                <Loader size={20} className="animate-spin text-purple-400" />
              </div>
            )}
          </div>
        </div>
      )}
      <div className="h-6" />
    </DashboardLayout>
  )
}
