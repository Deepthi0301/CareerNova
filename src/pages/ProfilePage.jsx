import { useState, useEffect, useRef } from 'react'
import DashboardLayout from '../components/DashboardLayout'
import { profileApi, resumeApi, parserApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import {
  User, Phone, MapPin, Linkedin, Github, Globe, FileText,
  Plus, Trash2, Save, X, Upload, Download, Star, AlertCircle,
  CheckCircle, Loader, Briefcase, GraduationCap,
  Award, Code, Heart, FolderOpen
} from 'lucide-react'

// ── Reusable sub-components ───────────────────────────────────────────────

function SectionCard({ title, icon: Icon, iconColor = 'purple', children, action }) {
  const colors = {
    purple: 'bg-purple-50 text-purple-600',
    blue: 'bg-blue-50 text-blue-600',
    pink: 'bg-pink-50 text-pink-600',
    orange: 'bg-orange-50 text-orange-600',
    green: 'bg-emerald-50 text-emerald-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  }
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[iconColor]}`}>
            <Icon size={16} />
          </div>
          <h2 className="font-bold text-gray-900 text-sm">{title}</h2>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

function InputField({ label, value, onChange, type = 'text', placeholder, multiline, rows = 3, icon: Icon }) {
  const base = "w-full border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent transition"
  return (
    <div>
      {label && <label className="block text-xs font-semibold text-gray-600 mb-1.5">{label}</label>}
      <div className="relative">
        {Icon && !multiline && (
          <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        )}
        {multiline ? (
          <textarea
            value={value || ''} onChange={onChange} placeholder={placeholder}
            rows={rows}
            className={`${base} px-3 py-2.5 resize-none`}
          />
        ) : (
          <input
            type={type} value={value || ''} onChange={onChange} placeholder={placeholder}
            className={`${base} py-2.5 ${Icon ? 'pl-9 pr-3' : 'px-3'}`}
          />
        )}
      </div>
    </div>
  )
}

function SkillTag({ skill, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 text-xs font-semibold px-3 py-1.5 rounded-full border border-purple-100">
      {skill}
      {onRemove && (
        <button onClick={onRemove} className="ml-1 text-purple-400 hover:text-purple-700">
          <X size={11} />
        </button>
      )}
    </span>
  )
}

function AddSkillInput({ onAdd, placeholder }) {
  const [val, setVal] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (val.trim()) { onAdd(val.trim()); setVal('') }
  }
  return (
    <form onSubmit={submit} className="flex gap-2 mt-3">
      <input
        value={val} onChange={e => setVal(e.target.value)} placeholder={placeholder}
        className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
      />
      <button type="submit" className="btn-primary text-xs px-3 py-2">Add</button>
    </form>
  )
}

// ── RESUME UPLOAD CARD ────────────────────────────────────────────────────
function ResumeSection({ resumes, onUpload, onDelete, onSetPrimary, uploading, uploadError }) {
  const fileRef = useRef()
  const [label, setLabel] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = (files) => {
    const file = files[0]
    if (!file) return
    onUpload(file, label || file.name)
    setLabel('')
  }

  const formatBytes = (b) => {
    if (!b) return '—'
    if (b < 1024) return `${b} B`
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
    return `${(b / (1024 * 1024)).toFixed(2)} MB`
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'

  const extBadge = (fmt) => {
    const styles = { pdf: 'bg-red-50 text-red-600 border-red-200', docx: 'bg-blue-50 text-blue-600 border-blue-200' }
    return <span className={`text-xs font-bold px-2 py-0.5 rounded border uppercase ${styles[fmt] || 'bg-gray-50 text-gray-600 border-gray-200'}`}>{fmt}</span>
  }

  return (
    <SectionCard title="Resume Management" icon={FileText} iconColor="blue">
      {/* Upload Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files) }}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all mb-4 ${
          dragOver ? 'border-purple-400 bg-purple-50' : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/40'
        }`}
      >
        <input ref={fileRef} type="file" accept=".pdf,.docx" className="hidden"
          onChange={e => handleFiles(e.target.files)} />
        <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mx-auto mb-3">
          <Upload size={22} className="text-blue-600" />
        </div>
        <p className="text-sm font-semibold text-gray-700">Drop your resume here or click to browse</p>
        <p className="text-xs text-gray-400 mt-1">PDF or DOCX · Max 10 MB</p>
      </div>

      {/* Label input */}
      <div className="flex gap-2 mb-4">
        <input
          value={label} onChange={e => setLabel(e.target.value)}
          placeholder='Label (optional) e.g. "Software Engineer CV"'
          className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="btn-primary text-xs flex items-center gap-1.5 px-4"
        >
          {uploading ? <Loader size={12} className="animate-spin" /> : <Upload size={12} />}
          Upload
        </button>
      </div>

      {/* Error */}
      {uploadError && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3 mb-4">
          <AlertCircle size={13} />
          {uploadError}
        </div>
      )}

      {/* Resume list */}
      {resumes.length === 0 ? (
        <div className="text-center py-6 text-gray-400">
          <FileText size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No resumes uploaded yet</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {resumes.map(r => (
            <li key={r.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100 group">
              <div className="w-9 h-9 bg-white border border-gray-200 rounded-lg flex items-center justify-center flex-shrink-0">
                <FileText size={16} className="text-gray-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-gray-900 truncate">{r.label || r.file_name}</span>
                  {extBadge(r.file_format)}
                  {r.is_primary && (
                    <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-100 font-semibold flex items-center gap-1">
                      <Star size={9} className="fill-purple-500" /> Primary
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  {r.file_name} · {formatBytes(r.file_size)} · Uploaded {formatDate(r.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {!r.is_primary && (
                  <button onClick={() => onSetPrimary(r.id)} title="Set as primary"
                    className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition">
                    <Star size={14} />
                  </button>
                )}
                <a
                  href={`/api/resumes/${r.id}/download`}
                  target="_blank" rel="noreferrer"
                  onClick={e => {
                    e.preventDefault()
                    const token = localStorage.getItem('ts_token')
                    fetch(`/api/resumes/${r.id}/download`, {
                      headers: { Authorization: `Bearer ${token}` }
                    }).then(res => res.blob()).then(blob => {
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a'); a.href = url; a.download = r.file_name; a.click()
                      URL.revokeObjectURL(url)
                    })
                  }}
                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                  title="Download"
                >
                  <Download size={14} />
                </a>
                <button onClick={() => onDelete(r.id)} title="Delete"
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

// ── EXPERIENCE ITEM ───────────────────────────────────────────────────────
function ExperienceItem({ item, onChange, onRemove }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-100 space-y-3">
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold text-gray-500 uppercase">Experience</span>
        <button onClick={onRemove} className="text-gray-400 hover:text-red-500 transition"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <InputField label="Company" value={item.company} onChange={e => onChange('company', e.target.value)} />
        <InputField label="Job Title" value={item.title} onChange={e => onChange('title', e.target.value)} />
        <InputField label="Location" value={item.location} onChange={e => onChange('location', e.target.value)} />
        <InputField label="Start Date" value={item.start_date} onChange={e => onChange('start_date', e.target.value)} placeholder="2022-07" />
      </div>
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <InputField label="End Date" value={item.end_date} onChange={e => onChange('end_date', e.target.value)} placeholder="Leave blank if current" />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 mt-5 cursor-pointer">
          <input type="checkbox" checked={!!item.current} onChange={e => onChange('current', e.target.checked)} className="accent-purple-600" />
          Current
        </label>
      </div>
      <InputField label="Description" value={item.description} onChange={e => onChange('description', e.target.value)} multiline rows={3} placeholder="Describe your responsibilities and achievements..." />
    </div>
  )
}

// ── EDUCATION ITEM ────────────────────────────────────────────────────────
function EducationItem({ item, onChange, onRemove }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-100 space-y-3">
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold text-gray-500 uppercase">Education</span>
        <button onClick={onRemove} className="text-gray-400 hover:text-red-500 transition"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <InputField label="Institution" value={item.institution} onChange={e => onChange('institution', e.target.value)} placeholder="MIT, Stanford, etc." />
        </div>
        <InputField label="Degree" value={item.degree} onChange={e => onChange('degree', e.target.value)} placeholder="Bachelor of Science" />
        <InputField label="Field of Study" value={item.field} onChange={e => onChange('field', e.target.value)} placeholder="Computer Science" />
        <InputField label="Start Year" value={item.start_year} onChange={e => onChange('start_year', e.target.value)} placeholder="2018" />
        <InputField label="End Year" value={item.end_year} onChange={e => onChange('end_year', e.target.value)} placeholder="2022" />
        <InputField label="GPA" value={item.gpa} onChange={e => onChange('gpa', e.target.value)} placeholder="3.9" />
      </div>
    </div>
  )
}

// ── PROJECT ITEM ──────────────────────────────────────────────────────────
function ProjectItem({ item, onChange, onRemove }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-100 space-y-3">
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold text-gray-500 uppercase">Project</span>
        <button onClick={onRemove} className="text-gray-400 hover:text-red-500 transition"><X size={14} /></button>
      </div>
      <InputField label="Project Name" value={item.name} onChange={e => onChange('name', e.target.value)} />
      <InputField label="Description" value={item.description} onChange={e => onChange('description', e.target.value)} multiline rows={2} />
      <div className="grid grid-cols-2 gap-3">
        <InputField label="Live URL" value={item.url} onChange={e => onChange('url', e.target.value)} placeholder="https://..." />
        <InputField label="GitHub URL" value={item.github_url} onChange={e => onChange('github_url', e.target.value)} placeholder="https://github.com/..." />
      </div>
      <InputField label="Tech Stack (comma separated)" value={(item.tech_stack || []).join(', ')}
        onChange={e => onChange('tech_stack', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} placeholder="React, FastAPI, PostgreSQL" />
    </div>
  )
}

// ── CERTIFICATION ITEM ────────────────────────────────────────────────────
function CertItem({ item, onChange, onRemove }) {
  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-100 space-y-3">
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold text-gray-500 uppercase">Certification</span>
        <button onClick={onRemove} className="text-gray-400 hover:text-red-500 transition"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <InputField label="Certificate Name" value={item.name} onChange={e => onChange('name', e.target.value)} />
        <InputField label="Issuer" value={item.issuer} onChange={e => onChange('issuer', e.target.value)} placeholder="AWS, Google, etc." />
        <InputField label="Date Issued" value={item.date} onChange={e => onChange('date', e.target.value)} placeholder="2024-01" />
        <InputField label="Expiry Date" value={item.expiry} onChange={e => onChange('expiry', e.target.value)} placeholder="2027-01" />
        <InputField label="Credential ID" value={item.credential_id} onChange={e => onChange('credential_id', e.target.value)} />
        <InputField label="Credential URL" value={item.url} onChange={e => onChange('url', e.target.value)} placeholder="https://..." />
      </div>
    </div>
  )
}

// ── MAIN PAGE ─────────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [parsing, setParsing] = useState(false)
  const [parseMsg, setParseMsg] = useState('')

  // Form state
  const [form, setForm] = useState({
    full_name: '', phone: '', location: '', linkedin_url: '', github_url: '',
    portfolio_url: '', professional_summary: '',
    education: [], work_experience: [], technical_skills: [], soft_skills: [],
    projects: [], certifications: [],
  })

  // Load profile
  useEffect(() => {
    Promise.all([profileApi.get(), resumeApi.list()])
      .then(([pData, rData]) => {
        const p = pData.profile || {}
        setForm({
          full_name: pData.user?.full_name || '',
          phone: p.phone || '',
          location: p.location || '',
          linkedin_url: p.linkedin_url || '',
          github_url: p.github_url || '',
          portfolio_url: p.portfolio_url || '',
          professional_summary: p.professional_summary || '',
          education: p.education || [],
          work_experience: p.work_experience || [],
          technical_skills: p.technical_skills || [],
          soft_skills: p.soft_skills || [],
          projects: p.projects || [],
          certifications: p.certifications || [],
        })
        setResumes(rData)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const fInput = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }))

  // List item helpers
  const updateListItem = (field, idx, key, val) => {
    setForm(prev => {
      const list = [...(prev[field] || [])]
      list[idx] = { ...list[idx], [key]: val }
      return { ...prev, [field]: list }
    })
  }
  const addListItem = (field, template) => setForm(prev => ({ ...prev, [field]: [...(prev[field] || []), template] }))
  const removeListItem = (field, idx) => setForm(prev => ({ ...prev, [field]: prev[field].filter((_, i) => i !== idx) }))

  // Save profile
  const save = async () => {
    setSaving(true); setSaveMsg('')
    try {
      await profileApi.update(form)
      await refreshUser()
      setSaveMsg('✓ Profile saved successfully!')
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err) {
      setSaveMsg('✗ ' + (err.message || 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  // Resume upload + parse (extract only — does NOT auto-fill profile)
  const handleUpload = async (file, label) => {
    setUploading(true); setUploadError(''); setParseMsg('')
    try {
      // 1. Upload file to resume store
      const r = await resumeApi.upload(file, label)
      setResumes(prev => [...prev, r])

      // 2. Parse resume to extract info (display only — no auto-fill)
      setParsing(true)
      setParseMsg('⏳ Parsing resume…')
      const parsed = await parserApi.parse(file, 'hybrid')
      const ext = parsed?.extracted_data || {}

      // Build a readable summary of extracted data
      const nameLine = ext.name ? `Name: ${ext.name}` : ''
      const skillsLine = (ext.technical_skills || []).length
        ? `Skills: ${(ext.technical_skills || []).slice(0, 10).join(', ')}`
        : ''
      const eduLine = (ext.education || []).length
        ? `Education: ${ext.education.map(e => `${e.degree || ''} at ${e.institution || ''}`).join('; ')}`
        : ''
      const expLine = (ext.work_experience || []).length
        ? `Experience: ${ext.work_experience.map(e => `${e.title || ''} at ${e.company || ''}`).join('; ')}`
        : ''
      const summary = [nameLine, skillsLine, eduLine, expLine].filter(Boolean).join(' | ')

      setParseMsg(
        `✅ Resume uploaded and parsed successfully!\n` +
        `Extracted: ${summary || 'data available'}\n\n` +
        `ℹ️ Your profile has NOT been changed. Manually enter your details in the form above and click Save Profile.`
      )
    } catch (err) {
      const msg = err.message || 'Failed'
      if (msg.toLowerCase().includes('upload') || msg.toLowerCase().includes('file')) {
        setUploadError(msg)
      } else {
        setParseMsg(`⚠️ Upload succeeded but parsing failed: ${msg}`)
      }
    } finally {
      setUploading(false)
      setParsing(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this resume?')) return
    try {
      await resumeApi.delete(id)
      setResumes(prev => prev.filter(r => r.id !== id))
    } catch (err) {
      alert(err.message)
    }
  }

  const handleSetPrimary = async (id) => {
    try {
      await resumeApi.update(id, { is_primary: true })
      setResumes(prev => prev.map(r => ({ ...r, is_primary: r.id === id })))
    } catch (err) { alert(err.message) }
  }

  if (loading) return (
    <DashboardLayout title="Profile & Resumes">
      <div className="flex items-center justify-center h-64">
        <Loader size={28} className="animate-spin text-purple-600" />
      </div>
    </DashboardLayout>
  )

  const initials = form.full_name ? form.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'U'

  return (
    <DashboardLayout title="Profile & Resumes" subtitle="Manage your personal information and resume files">
      {/* Save bar */}
      <div className="flex items-center justify-between mb-6">
        <div>
          {saveMsg && (
            <span className={`text-sm font-medium flex items-center gap-1.5 ${saveMsg.startsWith('✓') ? 'text-green-600' : 'text-red-600'}`}>
              {saveMsg.startsWith('✓') ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
              {saveMsg}
            </span>
          )}
        </div>
        <button onClick={save} disabled={saving}
          className="btn-primary flex items-center gap-2">
          {saving ? <Loader size={15} className="animate-spin" /> : <Save size={15} />}
          Save Profile
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* ── LEFT COLUMN ───────────────────────────── */}
        <div className="space-y-5">
          {/* Avatar Card */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 text-center">
            <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
              <span className="text-white text-2xl font-extrabold">{initials}</span>
            </div>
            <h3 className="font-bold text-gray-900 text-base">{form.full_name || 'Your Name'}</h3>
            <p className="text-sm text-gray-500 mt-0.5">{user?.email}</p>
            {form.location && <p className="text-xs text-gray-400 mt-1 flex items-center justify-center gap-1"><MapPin size={11} />{form.location}</p>}
            <div className="flex justify-center gap-3 mt-3">
              {form.linkedin_url && <a href={form.linkedin_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-700"><Linkedin size={16} /></a>}
              {form.github_url && <a href={form.github_url} target="_blank" rel="noreferrer" className="text-gray-700 hover:text-gray-900"><Github size={16} /></a>}
              {form.portfolio_url && <a href={form.portfolio_url} target="_blank" rel="noreferrer" className="text-purple-600 hover:text-purple-700"><Globe size={16} /></a>}
            </div>
          </div>

          {/* Technical Skills */}
          <SectionCard title="Technical Skills" icon={Code} iconColor="purple">
            <div className="flex flex-wrap gap-2">
              {(form.technical_skills || []).map((s, i) => (
                <SkillTag key={i} skill={s} onRemove={() => setForm(p => ({ ...p, technical_skills: p.technical_skills.filter((_, j) => j !== i) }))} />
              ))}
            </div>
            <AddSkillInput placeholder="e.g. Python, React…" onAdd={s => setForm(p => ({ ...p, technical_skills: [...p.technical_skills, s] }))} />
          </SectionCard>

          {/* Soft Skills */}
          <SectionCard title="Soft Skills" icon={Heart} iconColor="pink">
            <div className="flex flex-wrap gap-2">
              {(form.soft_skills || []).map((s, i) => (
                <span key={i} className="inline-flex items-center gap-1 bg-pink-50 text-pink-700 text-xs font-semibold px-3 py-1.5 rounded-full border border-pink-100">
                  {s}
                  <button onClick={() => setForm(p => ({ ...p, soft_skills: p.soft_skills.filter((_, j) => j !== i) }))} className="ml-1 text-pink-400 hover:text-pink-700"><X size={11} /></button>
                </span>
              ))}
            </div>
            <AddSkillInput placeholder="e.g. Leadership, Communication…" onAdd={s => setForm(p => ({ ...p, soft_skills: [...p.soft_skills, s] }))} />
          </SectionCard>
        </div>

        {/* ── RIGHT COLUMN (2/3 width) ──────────────── */}
        <div className="lg:col-span-2 space-y-5">
          {/* Personal Information */}
          <SectionCard title="Personal Information" icon={User} iconColor="purple">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <InputField label="Full Name" value={form.full_name} onChange={fInput('full_name')} icon={User} placeholder="Jane Doe" />
              </div>
              <InputField label="Phone Number" value={form.phone} onChange={fInput('phone')} icon={Phone} placeholder="+1 (555) 000-0000" />
              <InputField label="Location" value={form.location} onChange={fInput('location')} icon={MapPin} placeholder="San Francisco, CA" />
              <InputField label="LinkedIn URL" value={form.linkedin_url} onChange={fInput('linkedin_url')} icon={Linkedin} placeholder="https://linkedin.com/in/..." />
              <InputField label="GitHub URL" value={form.github_url} onChange={fInput('github_url')} icon={Github} placeholder="https://github.com/..." />
              <div className="sm:col-span-2">
                <InputField label="Portfolio URL" value={form.portfolio_url} onChange={fInput('portfolio_url')} icon={Globe} placeholder="https://yourportfolio.com" />
              </div>
              <div className="sm:col-span-2">
                <InputField label="Professional Summary" value={form.professional_summary} onChange={fInput('professional_summary')}
                  multiline rows={4} placeholder="A passionate software engineer with 3+ years of experience building scalable web applications…" />
              </div>
            </div>
          </SectionCard>

          {/* Work Experience */}
          <SectionCard
            title="Work Experience" icon={Briefcase} iconColor="blue"
            action={
              <button onClick={() => addListItem('work_experience', { company: '', title: '', location: '', start_date: '', end_date: '', current: false, description: '' })}
                className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-100">
                <Plus size={13} /> Add
              </button>
            }
          >
            {form.work_experience.length === 0
              ? <p className="text-sm text-gray-400 text-center py-4">No experience added yet. Click Add to get started.</p>
              : <div className="space-y-4">
                  {form.work_experience.map((item, idx) => (
                    <ExperienceItem key={idx} item={item}
                      onChange={(k, v) => updateListItem('work_experience', idx, k, v)}
                      onRemove={() => removeListItem('work_experience', idx)} />
                  ))}
                </div>
            }
          </SectionCard>

          {/* Education */}
          <SectionCard
            title="Education" icon={GraduationCap} iconColor="indigo"
            action={
              <button onClick={() => addListItem('education', { institution: '', degree: '', field: '', start_year: '', end_year: '', gpa: '' })}
                className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-100">
                <Plus size={13} /> Add
              </button>
            }
          >
            {form.education.length === 0
              ? <p className="text-sm text-gray-400 text-center py-4">No education added yet.</p>
              : <div className="space-y-4">
                  {form.education.map((item, idx) => (
                    <EducationItem key={idx} item={item}
                      onChange={(k, v) => updateListItem('education', idx, k, v)}
                      onRemove={() => removeListItem('education', idx)} />
                  ))}
                </div>
            }
          </SectionCard>

          {/* Projects */}
          <SectionCard
            title="Projects" icon={FolderOpen} iconColor="orange"
            action={
              <button onClick={() => addListItem('projects', { name: '', description: '', tech_stack: [], url: '', github_url: '' })}
                className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-100">
                <Plus size={13} /> Add
              </button>
            }
          >
            {form.projects.length === 0
              ? <p className="text-sm text-gray-400 text-center py-4">No projects added yet.</p>
              : <div className="space-y-4">
                  {form.projects.map((item, idx) => (
                    <ProjectItem key={idx} item={item}
                      onChange={(k, v) => updateListItem('projects', idx, k, v)}
                      onRemove={() => removeListItem('projects', idx)} />
                  ))}
                </div>
            }
          </SectionCard>

          {/* Certifications */}
          <SectionCard
            title="Certifications" icon={Award} iconColor="green"
            action={
              <button onClick={() => addListItem('certifications', { name: '', issuer: '', date: '', expiry: '', credential_id: '', url: '' })}
                className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-100">
                <Plus size={13} /> Add
              </button>
            }
          >
            {form.certifications.length === 0
              ? <p className="text-sm text-gray-400 text-center py-4">No certifications added yet.</p>
              : <div className="space-y-4">
                  {form.certifications.map((item, idx) => (
                    <CertItem key={idx} item={item}
                      onChange={(k, v) => updateListItem('certifications', idx, k, v)}
                      onRemove={() => removeListItem('certifications', idx)} />
                  ))}
                </div>
            }
          </SectionCard>

          {/* Resume Management */}
          {parseMsg && (
            <div className={`flex items-center gap-2 text-sm rounded-lg px-4 py-3 border mb-2 ${
              parseMsg.startsWith('✅') ? 'bg-green-50 border-green-200 text-green-700'
              : parseMsg.startsWith('⚠️') ? 'bg-yellow-50 border-yellow-200 text-yellow-700'
              : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}>
              {parsing && <Loader size={13} className="animate-spin flex-shrink-0" />}
              <span>{parseMsg}</span>
            </div>
          )}
          <ResumeSection
            resumes={resumes}
            onUpload={handleUpload}
            onDelete={handleDelete}
            onSetPrimary={handleSetPrimary}
            uploading={uploading}
            uploadError={uploadError}
          />
        </div>
      </div>
    </DashboardLayout>
  )
}
