/**
 * InterviewPage.jsx – AI Interview Preparation Agent
 * Features: Role recommendations, question bank, prep plan, mock Q&A, doc upload
 */
import { useState, useEffect, useRef } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import { interviewApi } from '../services/api'
import MarkdownRenderer from '../components/MarkdownRenderer'
import {
  Brain, FileText, ChevronRight, ChevronDown, ChevronUp,
  CheckCircle, XCircle, Upload, Send, RotateCcw, Star,
  Calendar, BookOpen, Zap, Target, AlertCircle, Loader,
  Play, MessageSquare, Bot, Sparkles, ExternalLink
} from 'lucide-react'

// ── Helpers ──────────────────────────────────────────────────────────────────
const BADGE_COLOR = { easy: 'bg-green-100 text-green-700', medium: 'bg-yellow-100 text-yellow-700', hard: 'bg-red-100 text-red-700' }
const TYPE_COLOR = { technical: 'bg-blue-100 text-blue-700', hr: 'bg-purple-100 text-purple-700', coding: 'bg-orange-100 text-orange-700', project: 'bg-teal-100 text-teal-700' }
const SCORE_COLOR = (s) => s >= 8 ? 'text-green-600' : s >= 5 ? 'text-yellow-600' : 'text-red-500'

// ── Sub-components ────────────────────────────────────────────────────────────
function RoleCard({ rec, selected, onSelect }) {
  return (
    <div
      onClick={() => onSelect(rec.role)}
      className={`border rounded-xl p-4 cursor-pointer transition-all ${selected ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-purple-300 hover:bg-gray-50'}`}
    >
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-bold text-gray-900 text-sm">{rec.role}</h3>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${rec.match_score >= 60 ? 'bg-green-100 text-green-700' : rec.match_score >= 30 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600'}`}>
          {rec.match_score}% match
        </span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-1.5 mb-2">
        <div className="bg-purple-500 h-1.5 rounded-full" style={{ width: `${rec.match_score}%` }} />
      </div>
      <p className="text-xs text-gray-600 mb-2">{rec.why}</p>
      <div className="flex flex-wrap gap-1">
        {rec.matched_skills.slice(0, 4).map(s => (
          <span key={s} className="text-xs bg-green-50 text-green-700 border border-green-100 px-1.5 py-0.5 rounded">{s}</span>
        ))}
        {rec.missing_skills.slice(0, 2).map(s => (
          <span key={s} className="text-xs bg-red-50 text-red-600 border border-red-100 px-1.5 py-0.5 rounded">+{s}</span>
        ))}
      </div>
    </div>
  )
}

function QuestionCard({ q, index }) {
  const [expanded, setExpanded] = useState(false)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!answer.trim()) return
    setLoading(true)
    try {
      const fb = await interviewApi.feedback(q.q, answer, q.a, q.type)
      setFeedback(fb)
    } catch { setFeedback({ score: 0, label: 'Error', encouragement: 'Could not evaluate answer.', correct_answer: q.a, improvement_tips: [] }) }
    finally { setLoading(false) }
  }

  const reset = () => { setAnswer(''); setFeedback(null) }

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-gray-50"
        onClick={() => setExpanded(e => !e)}
      >
        <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{index + 1}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900">{q.q}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${TYPE_COLOR[q.type] || 'bg-gray-100 text-gray-600'}`}>{q.type}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${BADGE_COLOR[q.difficulty] || 'bg-gray-100 text-gray-600'}`}>{q.difficulty}</span>
            {q.project_specific && <span className="text-xs bg-teal-50 text-teal-700 px-1.5 py-0.5 rounded">From your resume</span>}
          </div>
        </div>
        {expanded ? <ChevronUp size={16} className="text-gray-400 flex-shrink-0" /> : <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />}
      </div>

      {expanded && (
        <div className="border-t border-gray-100 p-4 bg-gray-50">
          {!feedback ? (
            <>
              <label className="block text-xs font-semibold text-gray-700 mb-2">Your Answer</label>
              <textarea
                value={answer}
                onChange={e => setAnswer(e.target.value)}
                placeholder="Type your answer here... (or skip to view the model answer)"
                className="w-full border border-gray-300 rounded-lg p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400"
                rows={4}
              />
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={submit}
                  disabled={loading || !answer.trim()}
                  className="flex items-center gap-1.5 bg-purple-600 text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 transition"
                >
                  {loading ? <Loader size={12} className="animate-spin" /> : <Send size={12} />}
                  Get AI Feedback
                </button>
                <button
                  onClick={() => setExpanded(false)}
                  className="text-xs text-gray-500 hover:text-purple-600 font-medium"
                >
                  Skip → View answer
                </button>
              </div>
              <div className="mt-3 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                <p className="text-xs font-semibold text-blue-700 mb-1">Model Answer</p>
                <MarkdownRenderer content={q.a} compact className="text-blue-800" />
              </div>
            </>
          ) : (
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className={`text-2xl font-extrabold ${SCORE_COLOR(feedback.score)}`}>{feedback.score}/10</div>
                <div>
                  <span className={`text-sm font-bold ${SCORE_COLOR(feedback.score)}`}>{feedback.label}</span>
                  <p className="text-xs text-gray-600">{feedback.encouragement}</p>
                </div>
                <button onClick={reset} className="ml-auto flex items-center gap-1 text-xs text-gray-500 hover:text-purple-600 font-medium">
                  <RotateCcw size={12} /> Retry
                </button>
              </div>
              <div className="bg-green-50 border border-green-100 rounded-lg p-3 mb-2">
                <p className="text-xs font-semibold text-green-700 mb-1">Your answer:</p>
                <p className="text-xs text-gray-700">{answer}</p>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 mb-2">
                <p className="text-xs font-semibold text-blue-700 mb-1">Model answer:</p>
                <MarkdownRenderer content={feedback.correct_answer} compact className="text-blue-800" />
              </div>
              {feedback.improvement_tips?.length > 0 && (
                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-700 mb-1">Tips to improve:</p>
                  <ul className="space-y-1">
                    {feedback.improvement_tips.map((t, i) => <li key={i} className="text-xs text-amber-800">• {t}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function PrepPlanView({ plan }) {
  const [openDay, setOpenDay] = useState(1)
  if (!plan) return null
  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
          <Calendar size={20} className="text-purple-600" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">{plan.days}-Day Prep Plan — {plan.role}</h3>
          <p className="text-xs text-gray-500">{plan.total_questions} questions · {plan.resources?.length} resources · {plan.missing_skills_to_cover?.length > 0 ? `${plan.missing_skills_to_cover.length} skills to cover` : 'All key skills covered'}</p>
        </div>
      </div>
      {plan.missing_skills_to_cover?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 flex gap-2">
          <AlertCircle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-amber-700 mb-1">Skills to build during prep:</p>
            <div className="flex flex-wrap gap-1">
              {plan.missing_skills_to_cover.map(s => <span key={s} className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">{s}</span>)}
            </div>
          </div>
        </div>
      )}
      <div className="space-y-2">
        {plan.plan?.map(day => (
          <div key={day.day} className="border border-gray-200 rounded-xl overflow-hidden">
            <div
              className={`flex items-center gap-3 p-3 cursor-pointer ${openDay === day.day ? 'bg-purple-50 border-b border-purple-100' : 'hover:bg-gray-50'}`}
              onClick={() => setOpenDay(openDay === day.day ? null : day.day)}
            >
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                D{day.day}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{day.focus}</p>
                <p className="text-xs text-gray-500">{day.tasks?.length} tasks</p>
              </div>
              {openDay === day.day ? <ChevronUp size={14} className="ml-auto text-gray-400" /> : <ChevronRight size={14} className="ml-auto text-gray-400" />}
            </div>
            {openDay === day.day && (
              <ul className="p-3 space-y-2">
                {day.tasks?.map((task, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                    <CheckCircle size={13} className="text-purple-500 flex-shrink-0 mt-0.5" />
                    {task}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4">
        <h4 className="text-xs font-semibold text-gray-700 mb-2">📚 Recommended Resources</h4>
        <div className="grid sm:grid-cols-2 gap-2">
          {plan.resources?.map(r => (
            <a key={r.name} href={r.url} target="_blank" rel="noreferrer"
              className="flex items-center gap-2 p-2.5 bg-white border border-gray-200 rounded-lg hover:border-purple-300 transition text-xs">
              <BookOpen size={14} className="text-purple-500" />
              <div>
                <p className="font-semibold text-gray-800">{r.name}</p>
                <p className="text-gray-500">{r.purpose}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function InterviewPage() {
  const [tab, setTab] = useState('recommend')
  const [ctx, setCtx] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Role recommendations
  const [recommendations, setRecommendations] = useState([])
  const [selectedRole, setSelectedRole] = useState('')
  const [customRole, setCustomRole] = useState('')

  // Resume upload for interview prep
  const [resumeFile, setResumeFile] = useState(null)
  const [uploadLoading, setUploadLoading] = useState(false)
  const resumeFileRef = useRef()

  // Resume context extracted from upload (for AI Coach)
  const [resumeContext, setResumeContext] = useState({ skills: [], projects: [], experience: [], education: [] })

  // Questions
  const [questions, setQuestions] = useState([])
  const [aiQuestions, setAiQuestions] = useState([])
  const [aiQLoading, setAiQLoading] = useState(false)
  const [qFilter, setQFilter] = useState('all')
  const [qLoading, setQLoading] = useState(false)

  // Prep plan
  const [plan, setPlan] = useState(null)
  const [planDays, setPlanDays] = useState(7)
  const [planLoading, setPlanLoading] = useState(false)
  const [topics, setTopics] = useState(null)
  const [topicsLoading, setTopicsLoading] = useState(false)
  const [topicsOpen, setTopicsOpen] = useState(false)

  // AI Coach chat
  const [coachHistory, setCoachHistory] = useState([])
  const [coachInput, setCoachInput] = useState('')
  const [coachLoading, setCoachLoading] = useState(false)
  const [coachSuggestions, setCoachSuggestions] = useState([
    'What technical topics should I study?',
    'Give me 5 hard questions for my role',
    'What are my weak areas based on my resume?',
    'Create a 1-week study plan for me',
  ])
  const coachEndRef = useRef()

  // Doc Q&A
  const [docFile, setDocFile] = useState(null)
  const [docQuestion, setDocQuestion] = useState('')
  const [docLoading, setDocLoading] = useState(false)
  const [docHistory, setDocHistory] = useState([])
  const docFileRef = useRef()

  // Load context on mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    interviewApi.context()
      .then(c => {
        setCtx(c)
        if (c.top_recommended_role) setSelectedRole(c.top_recommended_role)
        setRecommendations(c.recommendations || [])
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const loadQuestions = async (role, filter = 'all') => {
    if (!role) return
    setQLoading(true)
    try {
      const d = await interviewApi.questions(role, filter, 25)
      setQuestions(d.questions || [])
    } catch (e) { setError(e.message) }
    finally { setQLoading(false) }
  }

  const loadAIQuestions = async (role) => {
    if (!role) return
    setAiQLoading(true)
    try {
      const ctx2 = resumeContext.skills.length > 0 ? resumeContext : {
        skills: ctx?.top_skills || [],
        projects: [],
        experience: [],
      }
      const d = await interviewApi.aiQuestions(role, ctx2.skills, ctx2.projects, ctx2.experience, 'all', 10)
      setAiQuestions(d.questions || [])
    } catch (e) { setError(e.message) }
    finally { setAiQLoading(false) }
  }

  const loadPlan = async (role, days) => {
    if (!role) return
    setPlanLoading(true)
    try {
      const d = await interviewApi.prepPlan(role, days)
      setPlan(d)
    } catch (e) { setError(e.message) }
    finally { setPlanLoading(false) }
  }

  const loadTopics = async (role) => {
    if (!role) return
    setTopicsLoading(true)
    try {
      const ctx2 = resumeContext.skills.length > 0 ? resumeContext : { skills: ctx?.top_skills || [] }
      const d = await interviewApi.importantTopics(role, ctx2.skills, [])
      setTopics(d)
      setTopicsOpen(true)
    } catch (e) { setError(e.message) }
    finally { setTopicsLoading(false) }
  }

  const handleSelectRole = (role) => {
    setSelectedRole(role)
    if (tab === 'questions') loadQuestions(role, qFilter)
    if (tab === 'plan') loadPlan(role, planDays)
  }

  const handleTabChange = (t) => {
    setTab(t)
    const role = selectedRole || customRole
    if (t === 'questions' && role && questions.length === 0) loadQuestions(role, qFilter)
    if (t === 'plan' && role && !plan) loadPlan(role, planDays)
  }

  const submitDocQA = async () => {
    if (!docQuestion.trim() && !docFile) return
    setDocLoading(true)
    try {
      const d = await interviewApi.aiDocQA(docFile, docQuestion, docHistory)
      /* eslint-disable react-hooks/set-state-in-effect */
      setDocHistory(prev => [
        ...prev,
        { role: 'user', content: docQuestion, file: docFile?.name },
        { role: 'assistant', content: d.answer, questions: d.interview_questions },
      ])
      /* eslint-enable react-hooks/set-state-in-effect */
      setDocQuestion('')
    } catch (e) { setError(e.message) }
    finally { setDocLoading(false) }
  }

  const sendCoachMessage = async (msg) => {
    const message = msg || coachInput.trim()
    if (!message) return
    const role = selectedRole || customRole || ctx?.top_recommended_role || 'Software Engineer'
    const newHistory = [...coachHistory, { role: 'user', content: message }]
    /* eslint-disable react-hooks/set-state-in-effect */
    setCoachHistory(newHistory)
    /* eslint-enable react-hooks/set-state-in-effect */
    setCoachInput('')
    setCoachLoading(true)
    try {
      const ctx2 = resumeContext.skills.length > 0 ? resumeContext : { skills: ctx?.top_skills || [], projects: [], experience: [] }
      const d = await interviewApi.aiPrepChat(message, role, newHistory, ctx2)
      /* eslint-disable react-hooks/set-state-in-effect */
      setCoachHistory(h => [...h, { role: 'assistant', content: d.answer }])
      /* eslint-enable react-hooks/set-state-in-effect */
      if (d.suggestions?.length) setCoachSuggestions(d.suggestions)
    } catch (e) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setCoachHistory(h => [...h, { role: 'assistant', content: `⚠️ ${e.message || 'AI coach unavailable. Please try again.'}` }])
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    finally { setCoachLoading(false) }
  }

  const activeRole = selectedRole || customRole

  const TABS = [
    { key: 'recommend', label: 'Role Match', icon: Target },
    { key: 'questions', label: 'Questions', icon: MessageSquare },
    { key: 'plan', label: 'Prep Plan', icon: Calendar },
    { key: 'mock', label: 'Mock Q&A', icon: Play },
    { key: 'docqa', label: 'Doc Q&A', icon: FileText },
    { key: 'aicoach', label: 'AI Coach', icon: Bot },
  ]

  if (loading) return (
    <DashboardLayout title="Interview Prep" subtitle="Loading your profile…">
      <div className="flex items-center justify-center h-64">
        <Loader size={28} className="animate-spin text-purple-500" />
      </div>
    </DashboardLayout>
  )

  return (
    <DashboardLayout
      title="AI Interview Preparation"
      subtitle={ctx?.has_data
        ? `${ctx.name} · ${ctx.skill_count} skills · ${ctx.project_count} projects`
        : 'Upload your resume on the Profile page to get personalised questions'}
    >
      {/* Error banner */}
      {error && (
        <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-xs">
          <XCircle size={14} /> {error}
          <button onClick={() => setError('')} className="ml-auto font-bold">×</button>
        </div>
      )}

      {/* No data warning */}
      {!ctx?.has_data && (
        <div className="mb-5 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-800">Resume not uploaded yet</p>
            <p className="text-xs text-amber-700 mt-0.5">Go to <strong>Resume Builder</strong> to upload your resume. The AI will auto-extract your skills and generate personalised interview questions.</p>
          </div>
        </div>
      )}

      {/* Resume Upload for Interview Prep */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Upload size={16} className="text-purple-600" />
            Resume for Interview Prep:
          </div>
          {resumeFile ? (
            <span className="text-xs bg-purple-50 text-purple-700 border border-purple-100 px-3 py-1 rounded-lg">
              📎 {resumeFile.name}
            </span>
          ) : (
            <span className="text-xs text-gray-400">No resume selected — using profile skills</span>
          )}
          <button
            onClick={() => resumeFileRef.current?.click()}
            disabled={uploadLoading}
            className="text-xs bg-purple-600 text-white px-3 py-1.5 rounded-lg hover:bg-purple-700 disabled:opacity-60 transition font-semibold flex items-center gap-1.5"
          >
            {uploadLoading ? (
              <><RotateCcw size={12} className="animate-spin" /> Analyzing…</>
            ) : (
              <><Upload size={12} /> Upload Resume</>
            )}
          </button>
          {resumeFile && (
            <button
              onClick={() => { setResumeFile(null); resumeFileRef.current.value = '' }}
              className="text-xs text-gray-400 hover:text-red-500 transition"
            >
              × Clear
            </button>
          )}
          <input
            ref={resumeFileRef}
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files[0]
              if (!f) return
              setResumeFile(f)
              setUploadLoading(true)
              setError('')
              try {
                const d = await interviewApi.recommendFromResume(f)
                setRecommendations(d.recommendations || [])
                if (d.top_recommended_role) setSelectedRole(d.top_recommended_role)
                // Capture resume context for AI Coach
                setResumeContext({
                  skills: d.skills || [],
                  projects: d.projects || [],
                  experience: d.experience || [],
                  education: d.education || [],
                })
              } catch (err) {
                setError(err.message || 'Failed to analyze resume')
              } finally {
                setUploadLoading(false)
              }
            }}
          />
        </div>
      </div>

      {/* Role selector row */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Target size={16} className="text-purple-600" />
            Target Role:
          </div>
          <div className="flex flex-wrap gap-2 flex-1">
            {ctx?.recommendations?.slice(0, 3).map(r => (
              <button key={r.role} onClick={() => handleSelectRole(r.role)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${selectedRole === r.role ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-300 hover:border-purple-400'}`}>
                {r.role} · {r.match_score}%
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={customRole}
              onChange={e => setCustomRole(e.target.value)}
              placeholder="Custom role…"
              className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-purple-400 w-40"
            />
            <button
              onClick={() => { if (customRole) { setSelectedRole(''); handleSelectRole(customRole) } }}
              disabled={!customRole}
              className="text-xs bg-purple-600 text-white px-3 py-1.5 rounded-lg hover:bg-purple-700 disabled:opacity-50 transition font-semibold"
            >
              Go
            </button>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-5 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon
          return (
            <button key={t.key} onClick={() => handleTabChange(t.key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition flex-1 justify-center ${tab === t.key ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
              <Icon size={14} /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ── Tab: Role Recommendations ── */}
      {tab === 'recommend' && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Star size={16} className="text-purple-600" />
            <h2 className="font-bold text-gray-900 text-sm">Best-Matching Roles for Your Profile</h2>
          </div>
          {recommendations.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Brain size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">No role data yet — upload your resume to get personalised recommendations</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendations.map(r => (
                <RoleCard key={r.role} rec={r} selected={selectedRole === r.role} onSelect={handleSelectRole} />
              ))}
            </div>
          )}
          {ctx?.top_skills?.length > 0 && (
            <div className="mt-6 bg-white border border-gray-100 rounded-xl p-4 shadow-sm">
              <p className="text-xs font-semibold text-gray-700 mb-2">Your Top Skills</p>
              <div className="flex flex-wrap gap-2">
                {ctx.top_skills.map(s => (
                  <span key={s} className="text-xs bg-purple-50 text-purple-700 border border-purple-100 px-2 py-1 rounded-lg">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Questions ── */}
      {tab === 'questions' && (
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="flex gap-1">
              {['all', 'technical', 'hr', 'coding', 'project'].map(f => (
                <button key={f} onClick={() => { setQFilter(f); if (activeRole) loadQuestions(activeRole, f) }}
                  className={`text-xs px-2.5 py-1 rounded-lg font-medium capitalize transition ${qFilter === f ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {f}
                </button>
              ))}
            </div>
            {activeRole && (
              <button
                onClick={() => loadAIQuestions(activeRole)}
                disabled={aiQLoading}
                className="flex items-center gap-1.5 text-xs bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-3 py-1.5 rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 transition"
              >
                {aiQLoading ? <Loader size={12} className="animate-spin" /> : <Sparkles size={12} />}
                AI Generate
              </button>
            )}
            <span className="text-xs text-gray-500 ml-auto">{questions.length} questions</span>
          </div>
          {!activeRole && (
            <div className="text-center py-12 text-gray-400">
              <Target size={36} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Select a target role above to load questions</p>
            </div>
          )}
          {qLoading && <div className="flex justify-center py-12"><Loader size={24} className="animate-spin text-purple-500" /></div>}
          {!qLoading && activeRole && questions.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <MessageSquare size={36} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">No questions found for this filter</p>
            </div>
          )}
          <div className="space-y-2">
            {!qLoading && questions.map((q, i) => (
              <QuestionCard key={i} q={q} index={i} onAnswer={() => {}} />
            ))}
          </div>
          {/* AI-Generated Questions Section */}
          {aiQuestions.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={14} className="text-indigo-600" />
                <h3 className="text-sm font-bold text-gray-900">AI-Generated from your resume</h3>
                <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">
                  {aiQuestions.length} personalized
                </span>
              </div>
              <div className="space-y-2">
                {aiQuestions.map((q, i) => (
                  <QuestionCard key={`ai-${i}`} q={q} index={i} onAnswer={() => {}} />
                ))}
              </div>
            </div>
          )}
          {aiQLoading && (
            <div className="mt-4 flex items-center gap-2 text-xs text-indigo-600">
              <Loader size={14} className="animate-spin" />
              Generating personalized questions from your resume…
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Prep Plan ── */}
      {tab === 'plan' && (
        <div>
          <div className="flex items-center gap-3 mb-4">
            <div className="flex gap-2">
              {[7, 15].map(d => (
                <button key={d} onClick={() => { setPlanDays(d); if (activeRole) loadPlan(activeRole, d) }}
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition ${planDays === d ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {d}-Day Plan
                </button>
              ))}
            </div>
            {activeRole && !plan && !planLoading && (
              <button onClick={() => loadPlan(activeRole, planDays)}
                className="text-xs bg-purple-600 text-white px-3 py-1.5 rounded-lg hover:bg-purple-700 transition font-semibold">
                Generate Plan
              </button>
            )}
            {activeRole && plan && (
              <button
                onClick={() => loadTopics(activeRole)}
                disabled={topicsLoading}
                className="flex items-center gap-1.5 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition font-semibold ml-auto"
              >
                {topicsLoading ? <Loader size={12} className="animate-spin" /> : <BookOpen size={12} />}
                Important Topics
              </button>
            )}
          </div>
          {!activeRole && (
            <div className="text-center py-12 text-gray-400">
              <Calendar size={36} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Select a role to generate your personalised prep plan</p>
            </div>
          )}
          {planLoading && <div className="flex justify-center py-12"><Loader size={24} className="animate-spin text-purple-500" /></div>}
          {!planLoading && plan && <PrepPlanView plan={plan} />}

          {/* Important Topics Section */}
          {topics && (
            <div className="mt-6 border border-indigo-200 rounded-xl overflow-hidden">
              <div
                className="flex items-center gap-2 p-4 bg-indigo-50 cursor-pointer"
                onClick={() => setTopicsOpen(o => !o)}
              >
                <BookOpen size={16} className="text-indigo-600" />
                <h3 className="font-bold text-gray-900 text-sm flex-1">Important Topics to Study — {topics.role}</h3>
                <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">{topics.source === 'ai_generated' ? '✨ AI' : 'Guide'}</span>
                {topicsOpen ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
              </div>
              {topicsOpen && (
                <div className="p-4 space-y-3">
                  {topics.topics?.map((t, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-white border border-gray-100 rounded-lg">
                      <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-semibold text-gray-900">{t.topic}</p>
                          <span className="text-xs text-gray-400">~{t.hours}h</span>
                        </div>
                        <p className="text-xs text-gray-600 mb-1">{t.why}</p>
                        {t.resource && (
                          <a href={t.resource} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline">
                            <ExternalLink size={10} /> Learn more
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  {topics.hr_themes?.length > 0 && (
                    <div className="mt-3 p-3 bg-purple-50 border border-purple-100 rounded-lg">
                      <p className="text-xs font-semibold text-purple-700 mb-2">🎤 HR Interview Themes</p>
                      <div className="flex flex-wrap gap-2">
                        {topics.hr_themes.map((h, i) => (
                          <span key={i} className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-lg">{h}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {topics.study_tip && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="text-xs font-semibold text-amber-700 mb-1">💡 Study Tip</p>
                      <p className="text-xs text-amber-800">{topics.study_tip}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Mock Q&A ── */}
      {tab === 'mock' && (
        <div>
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-100 rounded-xl p-4 mb-5">
            <div className="flex items-center gap-2 mb-1">
              <Zap size={16} className="text-purple-600" />
              <h3 className="font-bold text-gray-900 text-sm">Mock Interview Practice</h3>
            </div>
            <p className="text-xs text-gray-600">Select a role, then practice answering questions. Get instant AI feedback on your responses.</p>
          </div>
          {!activeRole ? (
            <div className="text-center py-12 text-gray-400">
              <Play size={36} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Select a target role above to start mock interview</p>
            </div>
          ) : questions.length === 0 ? (
            <div className="text-center py-12">
              <button onClick={() => { handleTabChange('questions'); setTimeout(() => handleTabChange('mock'), 100) }}
                className="bg-purple-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg hover:bg-purple-700 transition">
                Load Questions for {activeRole}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-gray-500 font-medium">Practicing for: <strong className="text-purple-700">{activeRole}</strong> · {questions.length} questions</p>
              {questions.slice(0, 10).map((q, i) => (
                <QuestionCard key={i} q={q} index={i} onAnswer={() => {}} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Document Q&A ── */}
      {tab === 'docqa' && (
        <div>
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4 mb-5">
            <div className="flex items-center gap-2 mb-1">
              <FileText size={16} className="text-blue-600" />
              <h3 className="font-bold text-gray-900 text-sm">Document-Based Q&A</h3>
            </div>
            <p className="text-xs text-gray-600">Upload a job description, study material, or any PDF/DOCX. Ask questions and get AI answers from that document.</p>
          </div>

          {/* File upload */}
          <div className="mb-4">
            <div
              onClick={() => docFileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 rounded-xl p-5 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50 transition"
            >
              <Upload size={22} className="mx-auto mb-2 text-gray-400" />
              {docFile ? (
                <p className="text-sm font-semibold text-purple-700">{docFile.name}</p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-gray-700">Upload PDF or DOCX</p>
                  <p className="text-xs text-gray-500 mt-0.5">Job description, study notes, or any document</p>
                </>
              )}
            </div>
            <input ref={docFileRef} type="file" accept=".pdf,.docx" className="hidden"
              onChange={e => { if (e.target.files[0]) setDocFile(e.target.files[0]) }} />
          </div>

          {/* Quick action buttons */}
          {docFile && (
            <div className="flex flex-wrap gap-2 mb-4">
              <button
                onClick={() => { setDocQuestion('Generate interview questions from this document'); submitDocQA() }}
                className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition font-medium"
              >
                📝 Generate Interview Q&A
              </button>
              <button
                onClick={() => { setDocQuestion('What are the key requirements in this document?'); submitDocQA() }}
                className="text-xs bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1.5 rounded-lg hover:bg-purple-100 transition font-medium"
              >
                🔑 Key Requirements
              </button>
              <button
                onClick={() => { setDocQuestion('Summarize the main topics covered in this document'); submitDocQA() }}
                className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition font-medium"
              >
                📋 Summarize
              </button>
            </div>
          )}

          {/* Chat history */}
          <div className="space-y-3 mb-4 max-h-96 overflow-y-auto">
            {docHistory.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl px-4 py-3 text-xs ${msg.role === 'user' ? 'bg-purple-600 text-white' : 'bg-white border border-gray-200 text-gray-800'}`}>
                  {msg.file && <p className="text-purple-200 text-xs mb-1">📎 {msg.file}</p>}
                  {msg.role === 'user'
                    ? <p>{msg.content}</p>
                    : <MarkdownRenderer content={msg.content} compact />
                  }
                  {msg.questions?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-xs font-semibold text-blue-700 mb-1">Generated interview questions:</p>
                      {msg.questions.map((q, qi) => (
                        <p key={qi} className="text-xs text-gray-700 mb-1">• {q.q}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Input */}
          <div className="flex gap-2">
            <input
              value={docQuestion}
              onChange={e => setDocQuestion(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitDocQA() } }}
              placeholder={docFile ? "Ask a question about this document…" : "Upload a document first, then ask questions…"}
              className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <button
              onClick={submitDocQA}
              disabled={docLoading || !docQuestion.trim()}
              className="flex items-center gap-1.5 bg-purple-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-purple-700 disabled:opacity-50 transition"
            >
              {docLoading ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
              Ask
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1.5">Also try: &quot;Generate interview questions from this document&quot; or &quot;What are the key requirements?&quot;</p>
        </div>
      )}

      {/* ── Tab: AI Coach ── */}
      {tab === 'aicoach' && (
        <div className="flex flex-col h-full">
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl p-4 mb-5">
            <div className="flex items-center gap-2 mb-1">
              <Bot size={16} className="text-indigo-600" />
              <h3 className="font-bold text-gray-900 text-sm">AI Interview Coach</h3>
              {activeRole && <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">{activeRole}</span>}
            </div>
            <p className="text-xs text-gray-600">
              Your personalized coach for <strong>{activeRole || 'your target role'}</strong>.
              {resumeContext.skills.length > 0
                ? ` Using ${resumeContext.skills.length} skills from your uploaded resume.`
                : ctx?.skill_count > 0 ? ` Using ${ctx.skill_count} skills from your profile.` : ' Upload your resume for personalized advice.'}
            </p>
          </div>

          {/* Quick prompts when no history */}
          {coachHistory.length === 0 && (
            <div className="mb-4">
              <p className="text-xs text-gray-500 font-semibold mb-2">Quick prompts:</p>
              <div className="flex flex-wrap gap-2">
                {coachSuggestions.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => sendCoachMessage(s)}
                    className="text-xs bg-white border border-indigo-200 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition font-medium"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chat history */}
          <div className="flex-1 space-y-3 mb-4 max-h-[420px] overflow-y-auto">
            {coachHistory.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <Bot size={40} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">Ask me anything about your interview preparation!</p>
                <p className="text-xs mt-1">Select a role above and use the quick prompts to get started.</p>
              </div>
            )}
            {coachHistory.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
                    <Bot size={14} className="text-indigo-600" />
                  </div>
                )}
                <div className={`max-w-[80%] rounded-xl px-4 py-3 text-xs leading-relaxed ${msg.role === 'user' ? 'bg-purple-600 text-white' : 'bg-white border border-gray-200 text-gray-800'}`}>
                  {msg.role === 'user'
                    ? <p>{msg.content}</p>
                    : <MarkdownRenderer content={msg.content} compact />
                  }
                </div>
              </div>
            ))}
            {coachLoading && (
              <div className="flex justify-start">
                <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center mr-2 flex-shrink-0">
                  <Bot size={14} className="text-indigo-600" />
                </div>
                <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={coachEndRef} />
          </div>

          {/* Follow-up suggestions */}
          {coachHistory.length > 0 && coachSuggestions.length > 0 && !coachLoading && (
            <div className="flex flex-wrap gap-2 mb-3">
              {coachSuggestions.slice(0, 3).map((s, i) => (
                <button
                  key={i}
                  onClick={() => sendCoachMessage(s)}
                  className="text-xs bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-1 rounded-lg hover:bg-indigo-100 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="flex gap-2">
            <input
              value={coachInput}
              onChange={e => setCoachInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendCoachMessage() } }}
              placeholder={activeRole ? `Ask your coach about ${activeRole} preparation…` : 'Select a role above, then ask your coach…'}
              className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button
              onClick={() => sendCoachMessage()}
              disabled={coachLoading || !coachInput.trim()}
              className="flex items-center gap-1.5 bg-indigo-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              {coachLoading ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
              Ask
            </button>
          </div>
        </div>
      )}

      <div className="h-6" />
    </DashboardLayout>
  )
}
