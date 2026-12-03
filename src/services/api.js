// API service layer for CareerNova
// All /api/* calls are proxied to http://localhost:8000 by Vite (see vite.config.js)
export const API_BASE = ''

// Auth token helpers
export const getToken = () => localStorage.getItem('ts_token')
export const setToken = (t) => localStorage.setItem('ts_token', t)
export const removeToken = () => localStorage.removeItem('ts_token')
export const getUser = () => {
  try { return JSON.parse(localStorage.getItem('ts_user') || 'null') } catch { return null }
}
export const setUser = (u) => localStorage.setItem('ts_user', JSON.stringify(u))
export const removeUser = () => localStorage.removeItem('ts_user')

// Core fetch wrapper
async function apiFetch(path, options = {}) {
  const token = getToken()
  const headers = { 'Content-Type': 'application/json', ...options.headers }
  if (token) headers['Authorization'] = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  } catch {
    throw new Error('Cannot reach the server. Make sure the backend is running on port 8000.')
  }

  if (res.status === 401) {
    removeToken(); removeUser()
    window.location.href = '/login'
    throw new Error('Session expired — please sign in again.')
  }

  if (!res.ok) {
    let detail = `Server error (${res.status})`
    try {
      const body = await res.json()
      if (Array.isArray(body.detail)) {
        detail = body.detail.map(e => e.msg || JSON.stringify(e)).join('; ')
      } else if (typeof body.detail === 'string') {
        detail = body.detail
      } else if (body.message) {
        detail = body.message
      }
    } catch (_) { /* keep status-code message */ }
    throw new Error(detail)
  }

  if (res.status === 204) return null
  return res.json()
}

// Multipart upload helper
async function apiUpload(path, formData) {
  const token = getToken()
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

// ── Auth ──────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => apiFetch('/api/auth/login/json', { method: 'POST', body: JSON.stringify(data) }),
  me: () => apiFetch('/api/auth/me'),
  changePassword: (data) => apiFetch('/api/auth/change-password', { method: 'PUT', body: JSON.stringify(data) }),
  resetPassword: (email) => apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email }) }),
}

// ── Profile ───────────────────────────────────────────────────────────────
export const profileApi = {
  get: () => apiFetch('/api/profile'),
  update: (data) => apiFetch('/api/profile', { method: 'PUT', body: JSON.stringify(data) }),
  clear: () => apiFetch('/api/profile', { method: 'DELETE' }),
}

// ── Resumes ───────────────────────────────────────────────────────────────
export const resumeApi = {
  list: () => apiFetch('/api/resumes'),
  upload: async (file, label = '') => {
    const form = new FormData()
    form.append('file', file)
    form.append('label', label || file.name)
    return apiUpload('/api/resumes', form)
  },
  get: (id) => apiFetch(`/api/resumes/${id}`),
  update: (id, data) => apiFetch(`/api/resumes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => apiFetch(`/api/resumes/${id}`, { method: 'DELETE' }),
  downloadUrl: (id) => `${API_BASE}/api/resumes/${id}/download`,
}

// ── Parser ─────────────────────────────────────────────────────────────────
export const parserApi = {
  parse: async (file, parserType = 'hybrid') => {
    const form = new FormData()
    form.append('file', file)
    form.append('parser_type', parserType)
    return apiUpload('/api/parser/parse', form)
  },
  parseAndUpdateProfile: async (file, parserType = 'hybrid') => {
    const form = new FormData()
    form.append('file', file)
    form.append('parser_type', parserType)
    return apiUpload('/api/parser/parse-and-update-profile', form)
  },
  history: () => apiFetch('/api/parser/history'),
  get: (id) => apiFetch(`/api/parser/${id}`),
  delete: (id) => apiFetch(`/api/parser/${id}`, { method: 'DELETE' }),
}

// ── Internship Matching ───────────────────────────────────────────────────
export const internshipsApi = {
  // Match using saved profile skills
  match: () => apiFetch('/api/jobs/match'),
  // Match using a comma-separated skills list (from parsed resume)
  matchBySkills: (skills) => apiFetch(`/api/jobs/match?skills=${encodeURIComponent(skills.join(','))}`),
  // Upload resume + get matches immediately
  matchFromResume: async (file) => {
    const form = new FormData()
    form.append('file', file)
    return apiUpload('/api/jobs/match-from-resume', form)
  },
  detail: (id, skills) => {
    const q = skills?.length ? `?skills=${encodeURIComponent(skills.join(','))}` : ''
    return apiFetch(`/api/jobs/match/${id}${q}`)
  },
}

// ── Job Matching ───────────────────────────────────────────────────────────
export const jobsApi = {
  match: () => apiFetch('/api/jobs/jobs-match'),
  matchBySkills: (skills) => apiFetch(`/api/jobs/jobs-match?skills=${encodeURIComponent(skills.join(','))}`),
  matchFromResume: async (file) => {
    const form = new FormData()
    form.append('file', file)
    return apiUpload('/api/jobs/jobs-match-from-resume', form)
  },
  detail: (id, skills) => {
    const q = skills?.length ? `?skills=${encodeURIComponent(skills.join(','))}` : ''
    return apiFetch(`/api/jobs/match/${id}${q}`)
  },
}

// ── Skill Gap Analysis ─────────────────────────────────────────────────────
export const skillsApi = {
  roles: () => apiFetch('/api/skills/roles'),
  gap: (roleKey) => apiFetch(`/api/skills/gap/${roleKey}`),
  gapBySkills: (roleKey, skills) =>
    apiFetch(`/api/skills/gap/${roleKey}?skills=${encodeURIComponent(skills.join(','))}`),
  gapFromResume: async (roleKey, file) => {
    const form = new FormData()
    form.append('file', file)
    form.append('role_key', roleKey)
    return apiUpload('/api/skills/gap-from-resume', form)
  },
  gapAll: () => apiFetch('/api/skills/gap'),
}

// ── AI Mentor ──────────────────────────────────────────────────────────────
export const mentorApi = {
  // AI Career Mentor page — career domain only
  chat: (message, history = []) =>
    apiFetch('/api/mentor/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
  // Floating chatbot — CareerNova navigation + career domain
  chatNav: (message, history = []) =>
    apiFetch('/api/mentor/chat-nav', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
  context: () => apiFetch('/api/mentor/context'),
  chatWithResume: async (message, history = [], file = null) => {
    const form = new FormData()
    form.append('message', message)
    form.append('history_json', JSON.stringify(history))
    if (file) form.append('file', file)
    return apiUpload('/api/mentor/chat-with-resume', form)
  },
}

// ── Interview Prep ─────────────────────────────────────────────────────────
export const interviewApi = {
  context: () => apiFetch('/api/interview/context'),
  recommendRoles: () => apiFetch('/api/interview/recommend-roles'),
  recommendFromResume: async (file) => {
    const form = new FormData()
    form.append('file', file)
    return apiUpload('/api/interview/recommend-from-resume', form)
  },
  prepPlan: (role, days = 7) =>
    apiFetch('/api/interview/prep-plan', {
      method: 'POST',
      body: JSON.stringify({ role, days }),
    }),
  questions: (role, questionType = 'all', count = 20) =>
    apiFetch('/api/interview/questions', {
      method: 'POST',
      body: JSON.stringify({ role, question_type: questionType, count }),
    }),
  feedback: (question, userAnswer, correctAnswer, role) =>
    apiFetch('/api/interview/feedback', {
      method: 'POST',
      body: JSON.stringify({ question, user_answer: userAnswer, correct_answer: correctAnswer, role }),
    }),
  docQA: async (file, question) => {
    const form = new FormData()
    if (file) form.append('file', file)
    form.append('question', question)
    return apiUpload('/api/interview/doc-qa', form)
  },
  aiPrepChat: (message, role, history, resumeContext) =>
    apiFetch('/api/interview/ai-prep-chat', {
      method: 'POST',
      body: JSON.stringify({
        message,
        role,
        history: history || [],
        resume_skills: resumeContext?.skills || [],
        resume_projects: resumeContext?.projects || [],
        resume_experience: resumeContext?.experience || [],
      }),
    }),
  aiQuestions: (role, skills, projects, experience, questionType, count) =>
    apiFetch('/api/interview/ai-questions', {
      method: 'POST',
      body: JSON.stringify({
        role,
        skills: skills || [],
        projects: projects || [],
        experience: experience || [],
        question_type: questionType || 'all',
        count: count || 10,
      }),
    }),
  aiDocQA: async (file, question, historyArr) => {
    const form = new FormData()
    if (file) form.append('file', file)
    form.append('question', question)
    form.append('history_json', JSON.stringify(historyArr || []))
    return apiUpload('/api/interview/ai-doc-qa', form)
  },
  importantTopics: (role, candidateSkills, missingSkills) =>
    apiFetch('/api/interview/important-topics', {
      method: 'POST',
      body: JSON.stringify({
        role,
        candidate_skills: candidateSkills || [],
        missing_skills: missingSkills || [],
      }),
    }),
}

// ── Applications ───────────────────────────────────────────────────────────
export const applicationsApi = {
  apply: (data) => apiFetch('/api/applications', { method: 'POST', body: JSON.stringify(data) }),
  list: () => apiFetch('/api/applications'),
  appliedIds: () => apiFetch('/api/applications/applied-ids'),
  updateStatus: (id, status) => apiFetch(`/api/applications/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  withdraw: (id) => apiFetch(`/api/applications/${id}`, { method: 'DELETE' }),
}

// ── CV Builder ─────────────────────────────────────────────────────────────
export const cvApi = {
  preview: (targetRole = '') => apiFetch(`/api/cv/preview?target_role=${encodeURIComponent(targetRole)}`),
  text: (targetRole = '', sections = {}) => {
    const params = new URLSearchParams({ target_role: targetRole })
    if (sections && typeof sections === 'object') {
      Object.entries(sections).forEach(([k, v]) => params.append(k, String(v)))
    }
    return apiFetch(`/api/cv/text?${params.toString()}`)
  },
  downloadPdf: async (payload) => {
    const token = getToken()
    const res = await fetch('/api/cv/download/pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('PDF generation failed')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `CV_${new Date().toISOString().split('T')[0]}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  },
  downloadDocx: async (payload) => {
    const token = getToken()
    const res = await fetch('/api/cv/download/docx', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('DOCX generation failed')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `CV_${new Date().toISOString().split('T')[0]}.docx`
    a.click()
    URL.revokeObjectURL(url)
  },
}
