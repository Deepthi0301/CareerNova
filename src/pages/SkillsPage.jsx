import { useState, useEffect } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import ResumeUploadBar from '../components/ResumeUploadBar'
import { skillsApi } from '../services/api'
import {
  CheckCircle, XCircle, AlertCircle, Loader,
  BookOpen, ExternalLink, ChevronDown, ChevronUp, Zap, Target
} from 'lucide-react'
import { Link } from 'react-router-dom'

function ReadinessRing({ score }) {
  const dash = (score / 100) * 100
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444'
  const label = score >= 70 ? 'Strong' : score >= 40 ? 'Developing' : 'Beginner'
  return (
    <div className="relative w-28 h-28 mx-auto">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f3f4f6" strokeWidth="3" />
        <circle cx="18" cy="18" r="15.9" fill="none" stroke={color} strokeWidth="3"
          strokeDasharray={`${dash}, 100`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold text-gray-900">{score}</span>
        <span className="text-xs text-gray-500 font-medium">{label}</span>
      </div>
    </div>
  )
}

function SkillChip({ skill, matched }) {
  if (matched) return (
    <span className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full font-medium">
      <CheckCircle size={10} /> {skill}
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 text-xs bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-full font-medium">
      <XCircle size={10} /> {skill}
    </span>
  )
}

function RoadmapItem({ item, index }) {
  const [open, setOpen] = useState(index === 0)
  const priorityColor = item.priority === 'high' ? 'bg-red-100 text-red-700 border-red-200' : 'bg-yellow-100 text-yellow-700 border-yellow-200'
  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
            {index + 1}
          </div>
          <span className="text-sm font-semibold text-gray-800 capitalize">{item.skill}</span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${priorityColor}`}>
            {item.priority}
          </span>
        </div>
        {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-gray-50 pt-3 bg-gray-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-0.5">Platform</p>
              <p className="text-sm font-semibold text-gray-800">{item.platform}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 mb-0.5">Estimated Time</p>
              <p className="text-sm font-semibold text-gray-800">{item.estimated_duration}</p>
            </div>
          </div>
          <a
            href={item.url} target="_blank" rel="noreferrer"
            className="mt-3 flex items-center justify-center gap-2 w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold py-2 rounded-lg transition"
          >
            <BookOpen size={12} /> Start Learning <ExternalLink size={10} />
          </a>
        </div>
      )}
    </div>
  )
}

export default function SkillsPage() {
  const [roles, setRoles] = useState([])
  const [selectedRole, setSelectedRole] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [resumeFile, setResumeFile] = useState(null) // last uploaded file
  const [resumeSource, setResumeSource] = useState('profile')

  useEffect(() => {
    skillsApi.roles()
      .then(r => {
        setRoles(r)
        if (r.length) {
          setSelectedRole(r[0].key)
          return skillsApi.gap(r[0].key)
        }
      })
      .then(a => { if (a) setAnalysis(a) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleRoleChange = async (roleKey) => {
    setSelectedRole(roleKey)
    setAnalyzing(true)
    setAnalysis(null)
    try {
      let a
      if (resumeFile && resumeSource === 'resume') {
        a = await skillsApi.gapFromResume(roleKey, resumeFile)
      } else {
        a = await skillsApi.gap(roleKey)
      }
      setAnalysis(a)
    } catch (e) { setError(e.message) }
    finally { setAnalyzing(false) }
  }

  // Called when resume uploaded/selected
  const handleFileReady = async (file) => {
    setResumeFile(file)
    setResumeSource('resume')
    if (!selectedRole) return
    setAnalyzing(true)
    setAnalysis(null)
    try {
      const a = await skillsApi.gapFromResume(selectedRole, file)
      setAnalysis(a)
    } catch (e) { setError(e.message) }
    finally { setAnalyzing(false) }
  }

  // Called when switching back to profile
  const handleSkillsReady = async (skills) => {
    if (!skills) {
      setResumeFile(null)
      setResumeSource('profile')
      if (!selectedRole) return
      setAnalyzing(true)
      setAnalysis(null)
      try {
        const a = await skillsApi.gap(selectedRole)
        setAnalysis(a)
      } catch (e) { setError(e.message) }
      finally { setAnalyzing(false) }
    }
  }

  return (
    <DashboardLayout title="Skill Gap Analysis" subtitle="Compare your resume skills against target role requirements">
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

      {!loading && (
        <>
          {/* Role selector */}
          <div className="mb-6 bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="text-sm font-bold text-gray-900 mb-3">Select Target Role</h2>
            <div className="flex flex-wrap gap-2">
              {roles.map(r => (
                <button
                  key={r.key}
                  onClick={() => handleRoleChange(r.key)}
                  className={`text-xs font-semibold px-4 py-2 rounded-full border transition ${
                    selectedRole === r.key
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300 hover:text-purple-600'
                  }`}
                >
                  {r.title}
                </button>
              ))}
            </div>
          </div>

          {!analysis?.profile_complete && analysis && resumeSource !== 'resume' && (
            <div className="mb-5 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertCircle size={15} className="text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">No skills in your profile yet</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Upload a resume above or add skills on your{' '}
                  <Link to="/profile" className="underline font-semibold">Profile page</Link> to see your real skill gap.
                </p>
              </div>
            </div>
          )}

          {analysis && resumeSource === 'resume' && (
            <div className="mb-5 flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-xl px-4 py-3">
              <Zap size={14} className="text-purple-600" />
              <p className="text-xs text-purple-700">
                <span className="font-semibold">Analysing from uploaded resume</span>
                {' '}— {analysis.candidate_skills?.length || 0} skills extracted
              </p>
            </div>
          )}

          {analyzing && (
            <div className="flex items-center justify-center py-12">
              <Loader size={24} className="animate-spin text-purple-600" />
            </div>
          )}

          {analysis && !analyzing && (
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left: Score + Overview */}
              <div className="space-y-5">
                <div className="bg-white rounded-xl border border-gray-100 p-5 text-center">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">Role Readiness</p>
                  <ReadinessRing score={analysis.readiness_score} />
                  <p className="text-sm font-bold text-gray-900 mt-3">{analysis.role_title}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {analysis.all_matched.length} of {analysis.all_matched.length + analysis.all_missing.length} skills matched
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 p-5">
                  <p className="text-xs font-bold text-gray-700 mb-3">Score Breakdown</p>
                  {[
                    { label: 'Core Skills', score: analysis.core_skills.score, max: 60, matched: analysis.core_skills.matched.length, total: analysis.core_skills.total },
                    { label: 'Advanced Skills', score: analysis.advanced_skills.score, max: 30, matched: analysis.advanced_skills.matched.length, total: analysis.advanced_skills.total },
                    { label: 'Soft Skills', score: analysis.soft_skills.score, max: 10, matched: analysis.soft_skills.matched.length, total: analysis.soft_skills.total },
                  ].map(({ label, score, max, matched, total }) => (
                    <div key={label} className="mb-3">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-gray-600 font-medium">{label}</span>
                        <span className="text-gray-900 font-bold">{matched}/{total}</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full ${score / max >= 0.7 ? 'bg-green-500' : score / max >= 0.4 ? 'bg-yellow-400' : 'bg-red-400'}`}
                          style={{ width: `${(score / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {analysis.candidate_skills?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-100 p-5">
                    <p className="text-xs font-bold text-gray-700 mb-3 flex items-center gap-1">
                      <Zap size={12} className="text-purple-600" /> Your Skills ({analysis.candidate_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.candidate_skills.map(s => (
                        <span key={s} className="text-xs bg-purple-50 text-purple-700 border border-purple-100 px-2 py-0.5 rounded-full">{s}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Skills + Roadmap */}
              <div className="lg:col-span-2 space-y-5">
                <div className="bg-white rounded-xl border border-gray-100 p-5">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-3">Core Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.core_skills.matched.map(s => <SkillChip key={s} skill={s} matched />)}
                    {analysis.core_skills.missing.map(s => <SkillChip key={s} skill={s} matched={false} />)}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 p-5">
                  <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-3">Advanced Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.advanced_skills.matched.map(s => <SkillChip key={s} skill={s} matched />)}
                    {analysis.advanced_skills.missing.map(s => <SkillChip key={s} skill={s} matched={false} />)}
                  </div>
                </div>

                {analysis.learning_roadmap?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-100 p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <Target size={15} className="text-purple-600" />
                      <p className="text-sm font-bold text-gray-900">Personalised Learning Roadmap</p>
                    </div>
                    <p className="text-xs text-gray-500 mb-4">
                      These are your most impactful skills to learn next, with curated resources.
                    </p>
                    <div className="space-y-2">
                      {analysis.learning_roadmap.map((item, i) => (
                        <RoadmapItem key={item.skill} item={item} index={i} />
                      ))}
                    </div>
                  </div>
                )}

                {analysis.learning_roadmap?.length === 0 && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
                    <CheckCircle size={28} className="text-green-500 mx-auto mb-2" />
                    <p className="text-sm font-bold text-green-700">You have all required skills for this role!</p>
                    <p className="text-xs text-green-600 mt-1">Consider applying to internships or exploring advanced topics.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  )
}
