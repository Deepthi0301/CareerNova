import { useState, useEffect } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import ResumeUploadBar from '../components/ResumeUploadBar'
import { internshipsApi, applicationsApi } from '../services/api'
import {
  GraduationCap, MapPin, Clock, IndianRupee, CheckCircle, XCircle,
  AlertCircle, Loader, Zap, TrendingUp, ArrowRight, BookOpen, Star, Send
} from 'lucide-react'
import { Link } from 'react-router-dom'

const COLOR_CLASSES = {
  blue:   { ring: 'ring-blue-200',   bg: 'bg-blue-50',   text: 'text-blue-700',   bar: 'bg-blue-500',   dot: 'bg-blue-500' },
  indigo: { ring: 'ring-indigo-200', bg: 'bg-indigo-50', text: 'text-indigo-700', bar: 'bg-indigo-500', dot: 'bg-indigo-500' },
  orange: { ring: 'ring-orange-200', bg: 'bg-orange-50', text: 'text-orange-700', bar: 'bg-orange-500', dot: 'bg-orange-500' },
  yellow: { ring: 'ring-yellow-200', bg: 'bg-yellow-50', text: 'text-yellow-700', bar: 'bg-yellow-400', dot: 'bg-yellow-400' },
  green:  { ring: 'ring-green-200',  bg: 'bg-green-50',  text: 'text-green-700',  bar: 'bg-green-500',  dot: 'bg-green-500' },
  purple: { ring: 'ring-purple-200', bg: 'bg-purple-50', text: 'text-purple-700', bar: 'bg-purple-500', dot: 'bg-purple-500' },
  pink:   { ring: 'ring-pink-200',   bg: 'bg-pink-50',   text: 'text-pink-700',   bar: 'bg-pink-500',   dot: 'bg-pink-500' },
}

function scoreColor(score) {
  if (score >= 70) return 'text-green-700 bg-green-100 border-green-300'
  if (score >= 40) return 'text-yellow-700 bg-yellow-100 border-yellow-300'
  return 'text-red-700 bg-red-100 border-red-300'
}

function MatchBar({ score }) {
  const bar = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-yellow-400' : 'bg-red-400'
  return (
    <div className="w-full bg-gray-100 rounded-full h-2 mt-1.5">
      <div className={`${bar} h-2 rounded-full transition-all duration-500`} style={{ width: `${score}%` }} />
    </div>
  )
}

function InternshipCard({ job, onClick, active }) {
  const c = COLOR_CLASSES[job.logo_color] || COLOR_CLASSES.blue
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border-2 cursor-pointer transition-all hover:shadow-md p-5 ${
        active ? `border-purple-400 shadow-md ring-2 ${c.ring}` : 'border-gray-100 hover:border-purple-200'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0`}>
            <div className={`w-3.5 h-3.5 rounded-full ${c.dot}`} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-sm leading-tight">{job.title}</h3>
            <p className="text-xs text-gray-500 font-medium">{job.company}</p>
          </div>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border flex-shrink-0 ${scoreColor(job.match_score)}`}>
          {job.match_score}%
        </span>
      </div>
      <MatchBar score={job.match_score} />
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1"><MapPin size={10} />{job.location}</span>
        <span className="flex items-center gap-1"><Clock size={10} />{job.duration}</span>
        <span className="flex items-center gap-1"><IndianRupee size={10} />{job.stipend.replace('₹', '')}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {job.matched_skills.slice(0, 3).map(s => (
          <span key={s} className="text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full">{s}</span>
        ))}
        {job.missing_skills.slice(0, 2).map(s => (
          <span key={s} className="text-xs bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded-full">{s}</span>
        ))}
        {(job.matched_skills.length + job.missing_skills.length) > 5 && (
          <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
            +{(job.matched_skills.length + job.missing_skills.length) - 5} more
          </span>
        )}
      </div>
    </div>
  )
}

function DetailPanel({ job }) {
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [applyError, setApplyError] = useState('')

  // Reset applied state when job changes
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => { setApplied(false); setApplyError('') }, [job?.id])
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleApply = async () => {
    if (!job || applying || applied) return
    setApplying(true); setApplyError('')
    try {
      await applicationsApi.apply({
        listing_id: job.id,
        listing_type: 'internship',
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
    <div className="bg-white rounded-xl border border-gray-100 h-full flex flex-col items-center justify-center text-gray-400 p-10">
      <GraduationCap size={40} className="mb-3 opacity-30" />
      <p className="text-sm font-medium">Select an internship to view details</p>
    </div>
  )
  const c = COLOR_CLASSES[job.logo_color] || COLOR_CLASSES.blue
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-5 sticky top-6 max-h-[calc(100vh-10rem)] overflow-y-auto">
      <div className="flex items-start gap-4">
        <div className={`w-12 h-12 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0`}>
          <GraduationCap size={22} className={c.text} />
        </div>
        <div className="flex-1">
          <h2 className="font-bold text-gray-900">{job.title}</h2>
          <p className="text-sm text-gray-600 font-medium">{job.company}</p>
          <span className={`inline-block mt-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${scoreColor(job.match_score)}`}>
            {job.match_score}% Resume Match
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {[
          { icon: MapPin, v: job.location },
          { icon: Clock, v: job.duration },
          { icon: IndianRupee, v: job.stipend },
          { icon: GraduationCap, v: job.type },
        ].map(({ icon: Icon, v }) => (
          <div key={v} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2 text-xs text-gray-600">
            <Icon size={11} className="text-gray-400 flex-shrink-0" /><span className="truncate">{v}</span>
          </div>
        ))}
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-700 mb-1">Role Overview</p>
        <p className="text-xs text-gray-500 leading-relaxed">{job.description}</p>
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="font-semibold text-gray-700">Resume Match Score</span>
          <span className="font-bold text-gray-900">{job.match_score}%</span>
        </div>
        <MatchBar score={job.match_score} />
        <p className="text-xs text-gray-400 mt-1">Based on resume skills vs required skills</p>
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-700 mb-2">Required Skills</p>
        <div className="flex flex-wrap gap-1.5">
          {job.required_skills.map(s => {
            const matched = job.matched_skills.map(x => x.toLowerCase()).includes(s.toLowerCase())
            return matched
              ? <span key={s} className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 border border-green-200 px-2 py-1 rounded-full"><CheckCircle size={9} />{s}</span>
              : <span key={s} className="inline-flex items-center gap-1 text-xs bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded-full"><XCircle size={9} />{s}</span>
          })}
        </div>
      </div>

      {job.good_to_have?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-700 mb-2">Good to Have</p>
          <div className="flex flex-wrap gap-1.5">
            {job.good_to_have.map(s => {
              const matched = job.matched_skills.map(x => x.toLowerCase()).includes(s.toLowerCase())
              return <span key={s} className={`text-xs px-2 py-0.5 rounded-full border ${matched ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}>{s}</span>
            })}
          </div>
        </div>
      )}

      {job.missing_skills.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-amber-800 mb-2 flex items-center gap-1">
            <BookOpen size={12} /> Learn Missing Skills ({job.missing_skills.length})
          </p>
          <div className="flex flex-wrap gap-1 mb-3">
            {job.missing_skills.map(s => (
              <span key={s} className="text-xs bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full">{s}</span>
            ))}
          </div>
          <Link
            to="/dashboard/skills"
            className="flex items-center justify-center gap-1.5 w-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold py-2 rounded-lg transition"
          >
            <TrendingUp size={12} /> Open Skill Gap Analysis <ArrowRight size={11} />
          </Link>
        </div>
      )}

      {job.missing_skills.length === 0 && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
          <Star size={20} className="text-green-500 mx-auto mb-1" />
          <p className="text-xs font-bold text-green-700">Excellent Match!</p>
          <p className="text-xs text-green-600 mt-0.5">You meet all required skills for this role.</p>
        </div>
      )}

      {/* Apply Now */}
      <div className="border-t border-gray-100 pt-4 space-y-2">
        <button
          onClick={handleApply}
          disabled={applying || applied}
          className={`w-full flex items-center justify-center gap-2 text-white text-xs font-semibold py-2.5 rounded-lg transition ${
            applied ? 'bg-green-600 cursor-default' : 'bg-purple-600 hover:bg-purple-700 disabled:opacity-60'
          }`}
        >
          {applying ? <Loader size={13} className="animate-spin" /> : <Send size={13} />}
          {applied ? '✓ Applied' : applying ? 'Applying…' : 'Apply Now'}
        </button>
        {applyError && <p className="text-xs text-red-600 text-center">{applyError}</p>}
        {applied && (
          <p className="text-xs text-green-700 text-center">
            Application saved. View it in{' '}
            <Link to="/dashboard/applications" className="underline font-semibold">My Applications</Link>.
          </p>
        )}
      </div>
    </div>
  )
}

export default function InternshipsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [domain, setDomain] = useState('all')
  const [sortBy] = useState('match')
  const [resumeSkills, setResumeSkills] = useState(null) // null = use profile

  const load = async (skillsOverride) => {
    setLoading(true); setError('')
    try {
      let d
      if (skillsOverride) {
        d = await internshipsApi.matchBySkills(skillsOverride)
      } else {
        d = await internshipsApi.match()
      }
      setData(d)
      if (d.jobs?.length) setSelected(d.jobs[0])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(null) }, [])

  // Called by ResumeUploadBar when a resume file is ready
  const handleFileReady = async (file) => {
    setLoading(true); setError('')
    try {
      const d = await internshipsApi.matchFromResume(file)
      setData(d)
      setResumeSkills(d.candidate_skills)
      if (d.jobs?.length) setSelected(d.jobs[0])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // Switch back to profile mode
  const handleSkillsReady = (skills) => {
    if (!skills) {
      setResumeSkills(null)
      load(null)
    }
  }

  const domains = data ? ['all', ...new Set(data.jobs.map(j => j.domain))] : ['all']
  const filtered = (data?.jobs || [])
    .filter(j => domain === 'all' || j.domain === domain)
    .sort((a, b) => sortBy === 'match' ? b.match_score - a.match_score : 0)

  const topMatch = data?.jobs?.[0]

  return (
    <DashboardLayout
      title="Internship Matching"
      subtitle="Resume-powered matching — upload any resume to get personalised scores"
    >
      {/* Resume selector bar */}
      <ResumeUploadBar
        label="Resume"
        onFileReady={handleFileReady}
        onSkillsReady={handleSkillsReady}
      />

      {loading && (
        <div className="flex items-center justify-center h-64">
          <Loader size={28} className="animate-spin text-purple-600" />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-4 mb-4">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {data && !loading && (
        <>
          {/* Source banner */}
          {data.source === 'uploaded_resume' ? (
            <div className="mb-5 flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-xl px-4 py-3">
              <Zap size={14} className="text-purple-600" />
              <p className="text-xs text-purple-700">
                <span className="font-semibold">Matching from uploaded resume</span>
                {data.file_name && ` — ${data.file_name}`}
                {resumeSkills && ` (${resumeSkills.length} skills extracted)`}
              </p>
            </div>
          ) : !data.profile_complete ? (
            <div className="mb-5 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-5 py-4">
              <AlertCircle size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-amber-800">Your profile has no skills yet</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Upload a resume above to get instant matches, or add skills on the{' '}
                  <Link to="/profile" className="underline font-semibold">Profile page</Link>.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-5 grid sm:grid-cols-3 gap-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
                <Zap size={20} className="text-green-600 flex-shrink-0" />
                <div>
                  <p className="text-xs text-green-600 font-medium">Profile Skills</p>
                  <p className="text-lg font-extrabold text-green-700">{data.candidate_skills.length}</p>
                </div>
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 flex items-center gap-3">
                <GraduationCap size={20} className="text-purple-600 flex-shrink-0" />
                <div>
                  <p className="text-xs text-purple-600 font-medium">Internships Found</p>
                  <p className="text-lg font-extrabold text-purple-700">{data.jobs.length}</p>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3">
                <Star size={20} className="text-blue-600 flex-shrink-0" />
                <div>
                  <p className="text-xs text-blue-600 font-medium">Top Match</p>
                  <p className="text-lg font-extrabold text-blue-700">{topMatch?.match_score || 0}%</p>
                </div>
              </div>
            </div>
          )}

          {/* Domain filters */}
          <div className="flex flex-wrap items-center gap-2 mb-5">
            {domains.map(d => (
              <button
                key={d}
                onClick={() => setDomain(d)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition ${
                  domain === d
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-purple-700'
                }`}
              >
                {d === 'all' ? `All (${data.jobs.length})` : d}
              </button>
            ))}
          </div>

          {/* Two-column layout */}
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-3">
              {filtered.length === 0 && (
                <div className="text-center py-16 text-gray-400">
                  <GraduationCap size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No internships in this category.</p>
                </div>
              )}
              {filtered.map(job => (
                <InternshipCard
                  key={job.id} job={job}
                  onClick={() => setSelected(job)}
                  active={selected?.id === job.id}
                />
              ))}
            </div>
            <div className="lg:col-span-2">
              <DetailPanel job={selected} />
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  )
}
