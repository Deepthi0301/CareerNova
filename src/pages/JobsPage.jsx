import { useState, useEffect } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import ResumeUploadBar from '../components/ResumeUploadBar'
import { jobsApi, applicationsApi } from '../services/api'
import { Briefcase, MapPin, Clock, DollarSign, CheckCircle, XCircle,
  TrendingUp, AlertCircle, Loader, Zap, Send } from 'lucide-react'
import { Link } from 'react-router-dom'

const COLOR_MAP = {
  blue:   { bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200',   dot: 'bg-blue-500' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', dot: 'bg-indigo-500' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', dot: 'bg-orange-500' },
  yellow: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200', dot: 'bg-yellow-500' },
  green:  { bg: 'bg-green-50',  text: 'text-green-700',  border: 'border-green-200',  dot: 'bg-green-500' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', dot: 'bg-purple-500' },
  pink:   { bg: 'bg-pink-50',   text: 'text-pink-700',   border: 'border-pink-200',   dot: 'bg-pink-500' },
}

function ScoreBadge({ score }) {
  if (score >= 70) return <span className="text-xs font-bold px-2 py-1 rounded-full bg-green-100 text-green-700 border border-green-200">{score}% Match</span>
  if (score >= 40) return <span className="text-xs font-bold px-2 py-1 rounded-full bg-yellow-100 text-yellow-700 border border-yellow-200">{score}% Match</span>
  return <span className="text-xs font-bold px-2 py-1 rounded-full bg-red-100 text-red-700 border border-red-200">{score}% Match</span>
}

function MatchBar({ score }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-yellow-400' : 'bg-red-400'
  return (
    <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1">
      <div className={`${color} h-1.5 rounded-full transition-all`} style={{ width: `${score}%` }} />
    </div>
  )
}

function JobCard({ job, onSelect, selected }) {
  const colors = COLOR_MAP[job.logo_color] || COLOR_MAP.blue
  return (
    <div
      onClick={() => onSelect(job)}
      className={`bg-white rounded-xl border cursor-pointer transition-all hover:shadow-md p-5 ${
        selected ? 'border-purple-400 shadow-md ring-1 ring-purple-200' : 'border-gray-100 hover:border-purple-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${colors.bg} ${colors.border} border flex items-center justify-center flex-shrink-0`}>
            <div className={`w-3 h-3 rounded-full ${colors.dot}`} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-sm leading-tight">{job.title}</h3>
            <p className="text-xs text-gray-500 mt-0.5">{job.company}</p>
          </div>
        </div>
        <ScoreBadge score={job.match_score} />
      </div>
      <MatchBar score={job.match_score} />
      <div className="flex flex-wrap gap-2 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1"><MapPin size={11} />{job.location}</span>
        <span className="flex items-center gap-1"><Clock size={11} />{job.duration}</span>
        <span className="flex items-center gap-1"><DollarSign size={11} />{job.stipend}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {job.matched_skills.slice(0, 4).map(s => (
          <span key={s} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full">{s}</span>
        ))}
        {job.missing_skills.slice(0, 2).map(s => (
          <span key={s} className="text-xs bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded-full">{s}</span>
        ))}
      </div>
    </div>
  )
}

function JobDetail({ job }) {
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [applyError, setApplyError] = useState('')

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => { setApplied(false); setApplyError('') }, [job?.id])
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleApply = async () => {
    if (!job || applying || applied) return
    setApplying(true); setApplyError('')
    try {
      await applicationsApi.apply({
        listing_id: job.id,
        listing_type: 'job',
        title: job.title,
        company: job.company,
        location: job.location || '',
        stipend: job.stipend || '',
      })
      setApplied(true)
    } catch (e) {
      if (e.message?.includes('already applied')) setApplied(true)
      else setApplyError(e.message || 'Failed to apply')
    } finally {
      setApplying(false)
    }
  }

  if (!job) return (
    <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-400 h-full flex flex-col items-center justify-center">
      <Briefcase size={36} className="mx-auto mb-3 opacity-30" />
      <p className="text-sm font-medium">Select a job to see details</p>
    </div>
  )
  const colors = COLOR_MAP[job.logo_color] || COLOR_MAP.blue
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-5 sticky top-6 max-h-[calc(100vh-10rem)] overflow-y-auto">
      <div className="flex items-start gap-4">
        <div className={`w-12 h-12 rounded-xl ${colors.bg} ${colors.border} border flex items-center justify-center flex-shrink-0`}>
          <Briefcase size={20} className={colors.text} />
        </div>
        <div className="flex-1">
          <h2 className="font-bold text-gray-900 text-base">{job.title}</h2>
          <p className="text-sm text-gray-600">{job.company}</p>
        </div>
        <ScoreBadge score={job.match_score} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: MapPin, label: job.location },
          { icon: Clock, label: job.duration },
          { icon: DollarSign, label: job.stipend },
          { icon: Briefcase, label: job.type },
        ].map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-600">
            <Icon size={12} className="text-gray-400" />
            <span>{label}</span>
          </div>
        ))}
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-700 mb-1">About the Role</p>
        <p className="text-xs text-gray-500 leading-relaxed">{job.description}</p>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-gray-700">Match Score</p>
          <span className="text-xs font-bold text-gray-900">{job.match_score}%</span>
        </div>
        <MatchBar score={job.match_score} />
      </div>

      {job.matched_skills.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1">
            <CheckCircle size={12} className="text-green-500" /> Matched Skills ({job.matched_skills.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {job.matched_skills.map(s => (
              <span key={s} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full">{s}</span>
            ))}
          </div>
        </div>
      )}

      {job.missing_skills.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1">
            <XCircle size={12} className="text-red-400" /> Missing Skills ({job.missing_skills.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {job.missing_skills.map(s => (
              <span key={s} className="text-xs bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded-full">{s}</span>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-gray-100 pt-3 space-y-2">
        <Link to="/dashboard/skills" className="flex items-center justify-center gap-2 w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold py-2.5 rounded-lg transition">
          <TrendingUp size={13} /> Analyse Skill Gap for This Role
        </Link>
        <button
          onClick={handleApply}
          disabled={applying || applied}
          className={`w-full flex items-center justify-center gap-2 text-white text-xs font-semibold py-2.5 rounded-lg transition ${
            applied ? 'bg-green-600 cursor-default' : 'bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60'
          }`}
        >
          {applying ? <Loader size={13} className="animate-spin" /> : <Send size={13} />}
          {applied ? '✓ Applied' : applying ? 'Applying…' : 'Apply Now'}
        </button>
        {applyError && <p className="text-xs text-red-600 text-center">{applyError}</p>}
        {applied && (
          <p className="text-xs text-green-700 text-center">
            Application saved. View in{' '}
            <Link to="/dashboard/applications" className="underline font-semibold">My Applications</Link>.
          </p>
        )}
      </div>
    </div>
  )
}

export default function JobsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('all')

  const load = async () => {
    setLoading(true); setError('')
    try {
      const d = await jobsApi.match()
      setData(d)
      if (d.jobs?.length) setSelected(d.jobs[0])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [])

  const handleFileReady = async (file) => {
    setLoading(true); setError('')
    try {
      const d = await jobsApi.matchFromResume(file)
      setData(d)
      if (d.jobs?.length) setSelected(d.jobs[0])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  const handleSkillsReady = (skills) => {
    if (!skills) load()
  }

  const domains = data ? ['all', ...new Set(data.jobs.map(j => j.domain))] : ['all']
  const filtered = data?.jobs.filter(j => filter === 'all' || j.domain === filter) || []

  return (
    <DashboardLayout title="Job Matching" subtitle="Real match scores based on your resume or profile skills">
      {/* Resume selector */}
      <ResumeUploadBar label="Resume" onFileReady={handleFileReady} onSkillsReady={handleSkillsReady} />

      {loading && (
        <div className="flex items-center justify-center h-64">
          <Loader size={28} className="animate-spin text-purple-600" />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-4">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {data && !loading && !data.profile_complete && data.source !== 'uploaded_resume' && (
        <div className="mb-5 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <AlertCircle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">No skills found in your profile</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Upload a resume above or add skills on your{' '}
              <Link to="/profile" className="underline font-semibold">Profile page</Link> to get real match scores.
            </p>
          </div>
        </div>
      )}

      {data && !loading && (data.profile_complete || data.source === 'uploaded_resume') && (
        <div className="mb-5 flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
          <Zap size={14} className="text-green-600" />
          <p className="text-xs text-green-700">
            <span className="font-semibold">Matching against {data.candidate_skills.length} skills</span>
            {data.source === 'uploaded_resume' && data.file_name && ` from ${data.file_name}`}.
            {' '}Scores are real — based on your actual skills vs job requirements.
          </p>
        </div>
      )}

      {data && !loading && (
        <>
          <div className="flex gap-2 flex-wrap mb-5">
            {domains.map(d => (
              <button
                key={d}
                onClick={() => setFilter(d)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition ${
                  filter === d
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-purple-600'
                }`}
              >
                {d === 'all' ? `All (${data.jobs.length})` : d}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-3">
              {filtered.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-10">No jobs in this category.</p>
              )}
              {filtered.map(job => (
                <JobCard key={job.id} job={job} onSelect={setSelected} selected={selected?.id === job.id} />
              ))}
            </div>
            <div className="lg:col-span-2">
              <JobDetail job={selected} />
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  )
}
