/**
 * MentorPage.jsx – AI Career Mentor
 * Resume-based, LLM-powered career assistant.
 * - Upload a PDF/DOCX resume for context-aware Q&A
 * - Displays extracted profile + skills
 * - Quick prompts for resume review, skill gap, interview prep, etc.
 * - Full chat history with follow-up support
 */
import { useState, useEffect, useRef } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import { mentorApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import MarkdownRenderer from '../components/MarkdownRenderer'
import {
  Bot, Send, Loader, User, Zap, FileText, Briefcase,
  TrendingUp, Mic, RefreshCw, AlertCircle, Upload,
  CheckCircle, X, Sparkles, BookOpen, Info
} from 'lucide-react'

// ── Markdown renderer delegated to shared component ───────────────────────────
function MentorMessage({ content }) {
  return <MarkdownRenderer content={content} className="text-sm leading-relaxed" />
}

// ── Quick prompts ─────────────────────────────────────────────────────────────
const QUICK_PROMPTS = [
  { icon: FileText, text: 'Review my resume and suggest ATS improvements', label: 'Resume Review' },
  { icon: TrendingUp, text: 'What skills am I missing for a software engineering role?', label: 'Skill Gap' },
  { icon: Briefcase, text: 'Which internships and jobs match my profile best?', label: 'Job Matches' },
  { icon: Mic, text: 'Generate technical interview questions tailored to my resume', label: 'Interview Questions' },
  { icon: BookOpen, text: 'Create a personalized 30-day career prep roadmap', label: 'Learning Roadmap' },
  { icon: Sparkles, text: 'Analyze my resume strengths and weaknesses', label: 'Resume Strengths' },
]

// ── Main Component ────────────────────────────────────────────────────────────
export default function MentorPage() {
  const { user } = useAuth()
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ctx, setCtx] = useState(null)

  // Resume upload state
  const [resumeFile, setResumeFile] = useState(null)
  const [uploadedProfile, setUploadedProfile] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const resumeFileRef = useRef()

  const bottomRef = useRef()
  const inputRef = useRef()

  // Load mentor context on mount
  useEffect(() => {
    mentorApi.context()
      .then(c => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCtx(c)
      })
      .catch(() => {})

    const firstName = user?.full_name?.split(' ')[0] || 'there'
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages([{
      role: 'assistant',
      content: `Hi ${firstName}! 👋 I'm your CareerNova AI Mentor — powered by Google Gemini.\n\nI specialise in **career guidance** and I can help you with:\n• 📄 Resume review, ATS optimization and CV improvement suggestions\n• 📊 Skill gap analysis — what skills you're missing for your target role\n• 💼 Job and internship matching based on your actual profile\n• 🎤 Interview preparation — technical, HR and project-based questions\n• 🗺️ Personalized learning roadmaps\n• 🏆 Strengths and weaknesses analysis from your resume\n\n**Upload your resume** (PDF or DOCX) on the left for personalized analysis, or start chatting!`,
      timestamp: new Date().toISOString(),
    }])
  }, [user])

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendMessage = async (text) => {
    const msg = text || input.trim()
    if (!msg || loading) return
    setInput('')
    setError('')

    const userMsg = { role: 'user', content: msg, timestamp: new Date().toISOString() }
    const updatedHistory = [...messages, userMsg]
    setMessages(updatedHistory)
    setLoading(true)

    try {
      const historySlice = updatedHistory.slice(-20).map(m => ({
        role: m.role, content: m.content
      }))

      let res
      // If a resume was just uploaded with this message, send it as context
      // After first upload, subsequent messages use chat (file already in context via history)
      res = await mentorApi.chat(msg, historySlice)

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
      }])
    } catch (e) {
      setError(e.message || 'Failed to get response. Is the backend running?')
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const handleResumeUpload = async (file) => {
    if (!file) return
    setResumeFile(file)
    setUploadError('')
    setLoading(true)

    const introMsg = {
      role: 'user',
      content: `I've uploaded my resume: ${file.name}. Please analyze it and give me a comprehensive review — my strengths, areas for improvement, skill gaps, and suitable job roles.`,
      timestamp: new Date().toISOString(),
    }
    const updatedHistory = [...messages, introMsg]
    setMessages(updatedHistory)

    try {
      const historySlice = updatedHistory.slice(-20).map(m => ({
        role: m.role, content: m.content
      }))

      const res = await mentorApi.chatWithResume(
        introMsg.content,
        historySlice,
        file
      )

      if (res.parsed_profile) {
        setUploadedProfile(res.parsed_profile)
        // Refresh context
        mentorApi.context().then(c => setCtx(c)).catch(() => {})
      }

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
      }])
    } catch (e) {
      setUploadError(e.message || 'Failed to analyze resume')
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `I couldn't parse that resume file (${e.message}). Please make sure it's a valid PDF or DOCX file and try again.`,
        timestamp: new Date().toISOString(),
      }])
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const clearChat = () => {
    const firstName = user?.full_name?.split(' ')[0] || 'there'
    setMessages([{
      role: 'assistant',
      content: `Chat cleared! Hi ${firstName}, what would you like to explore?`,
      timestamp: new Date().toISOString(),
    }])
    setError('')
    setResumeFile(null)
    setUploadedProfile(null)
    setUploadError('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  const displayProfile = uploadedProfile || (ctx ? {
    name: ctx.name,
    skill_count: ctx.skill_count,
    education_count: ctx.education_count || 0,
    experience_count: 0,
    project_count: 0,
    skills: ctx.top_skills || [],
  } : null)

  return (
    <DashboardLayout
      title="AI Career Mentor"
      subtitle="Career guidance, resume review, skill gaps, interview prep — powered by Google Gemini"
    >
      <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-11rem)]">

        {/* ── Left sidebar ───────────────────────────────────────────────── */}
        <div className="lg:w-72 flex-shrink-0 space-y-4 overflow-y-auto">

          {/* AI Status card */}
          <div className="bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl p-5 text-white">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-3">
              <Sparkles size={24} className="text-white" />
            </div>
            <h3 className="font-bold text-base mb-1">CareerNova AI Mentor</h3>
            <p className="text-xs text-purple-100 leading-relaxed">
              Powered by Google Gemini. Upload your resume for personalized career advice.
            </p>
            {ctx && (
              <div className="mt-3 pt-3 border-t border-white/20 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-purple-200">AI Engine</span>
                  <span className={`font-bold text-xs px-1.5 py-0.5 rounded ${ctx.ai_enabled ? 'bg-green-500/30 text-green-200' : 'bg-yellow-500/30 text-yellow-200'}`}>
                    {ctx.ai_enabled ? '✓ Gemini Live' : '⚠ Keyword Mode'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-purple-200">Profile Skills</span>
                  <span className="font-bold">{ctx.skill_count}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-purple-200">Resume Uploaded</span>
                  <span className="font-bold">{ctx.has_resume ? '✓ Yes' : '✗ No'}</span>
                </div>
              </div>
            )}
          </div>

          {/* API key notice if not configured */}
          {ctx && !ctx.ai_enabled && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-2 mb-2">
                <Info size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-bold text-amber-800">Enable Full AI Mode</p>
              </div>
              <p className="text-xs text-amber-700 mb-2">
                Get a <strong>free</strong> Gemini API key and add it to your backend:
              </p>
              <ol className="text-xs text-amber-700 space-y-1 list-decimal list-inside">
                <li>Visit <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="underline font-semibold">Google AI Studio</a></li>
                <li>Create a free API key</li>
                <li>Add to <code className="bg-amber-100 px-1 rounded">backend/.env</code>:</li>
              </ol>
              <code className="block mt-2 bg-amber-100 text-amber-900 text-xs p-2 rounded font-mono break-all">
                GEMINI_API_KEY=your_key_here
              </code>
              <p className="text-xs text-amber-600 mt-1">Then restart the backend server.</p>
            </div>
          )}

          {/* Resume Upload */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <p className="text-xs font-bold text-gray-700 mb-3 flex items-center gap-1.5">
              <Upload size={12} className="text-purple-600" /> Resume Upload
            </p>

            {resumeFile ? (
              <div className="mb-3">
                <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2">
                  <FileText size={14} className="text-purple-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-purple-700 truncate">{resumeFile.name}</p>
                    {uploadedProfile && (
                      <p className="text-xs text-purple-500">
                        {uploadedProfile.skill_count} skills · {uploadedProfile.project_count} projects
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => { setResumeFile(null); setUploadedProfile(null); resumeFileRef.current.value = '' }}
                    className="text-purple-400 hover:text-red-500 transition"
                  >
                    <X size={12} />
                  </button>
                </div>
                {uploadedProfile && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {uploadedProfile.skills.slice(0, 8).map(s => (
                      <span key={s} className="text-xs bg-green-50 text-green-700 border border-green-100 px-1.5 py-0.5 rounded">
                        {s}
                      </span>
                    ))}
                    {uploadedProfile.skill_count > 8 && (
                      <span className="text-xs text-gray-400">+{uploadedProfile.skill_count - 8} more</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-gray-500 mb-3">
                Upload your resume to unlock personalized AI analysis of your actual skills, projects and experience.
              </p>
            )}

            {uploadError && (
              <div className="mb-2 flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-2 py-1.5">
                <AlertCircle size={11} /> {uploadError}
              </div>
            )}

            <button
              onClick={() => resumeFileRef.current?.click()}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-semibold py-2.5 rounded-lg transition"
            >
              <Upload size={12} />
              {resumeFile ? 'Upload Different Resume' : 'Upload Resume (PDF/DOCX)'}
            </button>
            <input
              ref={resumeFileRef}
              type="file"
              accept=".pdf,.docx"
              className="hidden"
              onChange={e => {
                const f = e.target.files[0]
                if (f) handleResumeUpload(f)
              }}
            />
          </div>

          {/* Quick prompts */}
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs font-bold text-gray-700 mb-3 flex items-center gap-1.5">
              <Zap size={12} className="text-purple-600" /> Quick Questions
            </p>
            <div className="space-y-2">
              {QUICK_PROMPTS.map(({ icon: Icon, text, label }) => (
                <button
                  key={label}
                  onClick={() => sendMessage(text)}
                  disabled={loading}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-gray-100 hover:border-purple-200 hover:bg-purple-50 text-xs font-medium text-gray-600 hover:text-purple-700 transition disabled:opacity-50"
                >
                  <Icon size={13} className="text-purple-500 flex-shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Profile snapshot */}
          {displayProfile && (displayProfile.skill_count > 0) && (
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                <CheckCircle size={12} className="text-green-500" /> Profile Data
              </p>
              <div className="space-y-1 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>Skills</span><span className="font-semibold text-purple-700">{displayProfile.skill_count}</span>
                </div>
                {displayProfile.education_count > 0 && (
                  <div className="flex justify-between">
                    <span>Education</span><span className="font-semibold text-purple-700">{displayProfile.education_count}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Clear chat */}
          <button
            onClick={clearChat}
            className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-gray-500 hover:text-purple-600 py-2 rounded-lg border border-gray-200 hover:border-purple-200 hover:bg-purple-50 transition"
          >
            <RefreshCw size={12} /> Clear Chat
          </button>
        </div>

        {/* ── Main chat window ─────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-br from-purple-500 to-pink-500'
                    : 'bg-gradient-to-br from-purple-600 to-indigo-600'
                }`}>
                  {msg.role === 'user'
                    ? <User size={14} className="text-white" />
                    : <Bot size={14} className="text-white" />}
                </div>

                <div className={`max-w-[78%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-purple-600 text-white rounded-tr-sm'
                    : 'bg-gray-50 border border-gray-100 text-gray-800 rounded-tl-sm'
                }`}>
                  {msg.role === 'user'
                    ? <p className="text-sm">{msg.content}</p>
                    : <MentorMessage content={msg.content} />}
                  <p className={`text-xs mt-1.5 ${msg.role === 'user' ? 'text-purple-200 text-right' : 'text-gray-400'}`}>
                    {msg.timestamp
                      ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : ''}
                  </p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Bot size={14} className="text-white" />
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex gap-1 items-center">
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-4 mb-2 flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-xs rounded-lg px-3 py-2">
              <AlertCircle size={12} /> {error}
              <button onClick={() => setError('')} className="ml-auto font-bold">×</button>
            </div>
          )}

          {/* Input bar */}
          <div className="border-t border-gray-100 p-4">
            <div className="flex gap-3 items-end">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={ctx?.ai_enabled
                  ? 'Ask me anything — career, resume, coding, general knowledge…'
                  : 'Ask me about your profile, skills, or career… (Add GEMINI_API_KEY for full AI)'}
                rows={1}
                className="flex-1 border border-gray-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent max-h-32 overflow-y-auto"
                style={{ minHeight: '44px' }}
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading || !input.trim()}
                className="w-11 h-11 flex-shrink-0 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl flex items-center justify-center transition"
              >
                {loading ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-2 text-center">
              Enter to send · Shift+Enter for new line
              {ctx?.ai_enabled
                ? ' · Gemini AI active'
                : ' · Add GEMINI_API_KEY for full AI responses'}
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
