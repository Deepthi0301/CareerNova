/**
 * FloatingMentor.jsx – General-purpose AI Assistant (like ChatGPT).
 * Connects to /api/mentor/chat which uses Google Gemini when configured.
 * Falls back to smart keyword mode when GEMINI_API_KEY is not set.
 * Shows AI status and setup instructions if needed.
 */
import { useState, useRef, useEffect, useCallback } from 'react'
import { X, Send, Minimize2, ChevronUp, Trash2, Sparkles } from 'lucide-react'
import { mentorApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import MarkdownRenderer from './MarkdownRenderer'

const QUICK_PROMPTS = [
  'How do I upload my resume?',
  'How does Internship Matching work?',
  'What is Skill Gap Analysis?',
  'What is my name?',
  'What skills do I have?',
  'How do I download my CV?',
]

function MsgBubble({ msg }) {
  const isUser = msg.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-2`}>
      {!isUser && (
        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center mr-1.5 flex-shrink-0 mt-0.5">
          <Sparkles size={10} className="text-white" />
        </div>
      )}
      <div className={`max-w-[88%] rounded-2xl px-3 py-2 leading-relaxed break-words ${
        isUser
          ? 'bg-purple-600 text-white rounded-br-sm'
          : 'bg-gray-100 text-gray-800 rounded-bl-sm'
      }`}>
        {isUser
          ? <span className="text-xs">{msg.content}</span>
          : <MarkdownRenderer content={msg.content} compact />
        }
      </div>
    </div>
  )
}

export default function FloatingMentor() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [unread, setUnread] = useState(0)
  const [aiEnabled, setAiEnabled] = useState(null) // null = unknown, true/false
  const bottomRef = useRef()
  const inputRef = useRef()

  // Check AI status and show welcome on first open
  useEffect(() => {
    if (open && messages.length === 0) {
      const firstName = user?.full_name?.split(' ')[0] || 'there'

      // Check if Gemini is enabled
      mentorApi.context()
        .then(ctx => {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setAiEnabled(ctx.ai_enabled)
          const aiNote = ctx.ai_enabled
            ? '✅ **Full AI mode active** (Google Gemini)'
            : '⚠️ **Limited mode** — Add `GEMINI_API_KEY` to `backend/.env` for full AI responses'

          // eslint-disable-next-line react-hooks/set-state-in-effect
          setMessages([{
            role: 'assistant',
            content: `Hi ${firstName}! 👋 I'm your **CareerNova Guide**.\n\n${aiNote}\n\nI can help you:\n• 🗺️ Navigate CareerNova features\n• 📄 Understand Resume Builder, Internship Matching, Skill Gap Analysis\n• 💼 Career and resume advice\n• 👤 Answer questions about your profile\n\nWhat would you like to know?`,
          }])
        })
        .catch(() => {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setMessages([{
            role: 'assistant',
            content: `Hi ${firstName}! 👋 I'm CareerNova AI.\n\nAsk me anything! Make sure the backend server is running on port 8000.`,
          }])
        })
    }
  }, [open, user]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll
  useEffect(() => {
    if (open && !minimized) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open, minimized])

  // Clear unread when opened
  useEffect(() => {
    if (open) setUnread(0)
  }, [open])

  const send = useCallback(async (text) => {
    const msg = text || input.trim()
    if (!msg || loading) return
    setInput('')

    const userMsg = { role: 'user', content: msg }
    const updated = [...messages, userMsg]
    setMessages(updated)
    setLoading(true)

    try {
      // Send last 12 messages as context for follow-up support
      const history = updated.slice(-12).map(m => ({ role: m.role, content: m.content }))
      const res = await mentorApi.chatNav(msg, history)
      setMessages(prev => [...prev, { role: 'assistant', content: res.reply }])
      if (!open) setUnread(u => u + 1)
    } catch (e) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Sorry, I ran into an issue: ${e.message}\n\nMake sure the backend server is running on port 8000.`,
      }])
    } finally {
      setLoading(false)
      if (open && !minimized) setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [input, loading, messages, open, minimized])

  const clearChat = () => {
    setMessages([])
    setUnread(0)
  }

  if (!user) return null

  return (
    <>
      {/* Floating button */}
      <div className="fixed bottom-6 right-6 z-50">
        {!open && (
          <button
            onClick={() => { setOpen(true); setMinimized(false) }}
            className="relative w-14 h-14 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-full shadow-lg hover:shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95"
            title="CareerNova AI Assistant"
          >
            <Sparkles size={22} className="text-white" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                {unread}
              </span>
            )}
          </button>
        )}

        {/* Chat panel */}
        {open && (
          <div className={`bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col transition-all duration-200 ${minimized ? 'h-14 w-72' : 'w-80 h-[520px] sm:w-96 sm:h-[560px]'}`}>
            {/* Header */}
            <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-t-2xl flex-shrink-0">
              <div className="w-7 h-7 bg-white/20 rounded-full flex items-center justify-center">
                <Sparkles size={14} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-bold">CareerNova Guide</p>
                <div className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${aiEnabled === true ? 'bg-green-400 animate-pulse' : aiEnabled === false ? 'bg-yellow-400' : 'bg-gray-400'}`} />
                  <p className="text-purple-200 text-xs">
                    {aiEnabled === true ? 'Gemini AI active' : aiEnabled === false ? 'Keyword mode — add API key' : 'Platform assistant'}
                  </p>
                </div>
              </div>
              <button onClick={clearChat} title="Clear chat" className="p-1 rounded hover:bg-white/20 text-white/70 hover:text-white transition">
                <Trash2 size={13} />
              </button>
              <button onClick={() => setMinimized(m => !m)} className="p-1 rounded hover:bg-white/20 text-white transition">
                {minimized ? <ChevronUp size={14} /> : <Minimize2 size={14} />}
              </button>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-white/20 text-white transition">
                <X size={14} />
              </button>
            </div>

            {!minimized && (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-3 py-3">
                  {messages.map((m, i) => <MsgBubble key={i} msg={m} />)}
                  {loading && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center mr-1.5 flex-shrink-0">
                        <Sparkles size={10} className="text-white" />
                      </div>
                      <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-3 py-2 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Quick prompts (only before first user message) */}
                {messages.filter(m => m.role === 'user').length === 0 && (
                  <div className="px-3 pb-2 flex flex-wrap gap-1">
                    {QUICK_PROMPTS.map(p => (
                      <button key={p} onClick={() => send(p)}
                        className="text-xs bg-purple-50 text-purple-700 border border-purple-100 rounded-lg px-2 py-1 hover:bg-purple-100 transition">
                        {p}
                      </button>
                    ))}
                  </div>
                )}

                {/* Input */}
                <div className="border-t border-gray-100 px-3 py-2.5 flex gap-2 flex-shrink-0">
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                    placeholder="Ask anything…"
                    className="flex-1 text-xs border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    disabled={loading}
                  />
                  <button
                    onClick={() => send()}
                    disabled={loading || !input.trim()}
                    className="w-8 h-8 bg-purple-600 rounded-xl flex items-center justify-center hover:bg-purple-700 disabled:opacity-40 transition flex-shrink-0"
                  >
                    <Send size={13} className="text-white" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
