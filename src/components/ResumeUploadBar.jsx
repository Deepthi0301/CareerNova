/**
 * ResumeUploadBar – reusable component for inline resume upload + selection
 * used by InternshipsPage, JobsPage, SkillsPage.
 */
import { useState, useRef, useEffect } from 'react'
import { Upload, FileText, ChevronDown, Loader, CheckCircle, X } from 'lucide-react'
import { resumeApi } from '../services/api'

export default function ResumeUploadBar({ onSkillsReady, onFileReady, label = 'Resume' }) {
  const [resumes, setResumes] = useState([])
  const [selected, setSelected] = useState(null)   // { id, label, file_name }
  const [uploading, setUploading] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('profile') // 'profile' | 'resume'
  const fileRef = useRef()
  const dropRef = useRef()

  useEffect(() => {
    resumeApi.list()
      .then(list => setResumes(list || []))
      .catch(() => {})
  }, [])

  const handleFileUpload = async (file) => {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      // 1. Store the file in the resume store
      const r = await resumeApi.upload(file, file.name)
      setResumes(prev => [...prev, r])
      // 2. Parse the new resume and get skills
      await parseAndNotify(file, r)
    } catch (e) {
      setError(e.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const parseAndNotify = async (file, resumeRecord) => {
    setParsing(true)
    try {
      // notify parent with the raw file — parent calls the appropriate API
      if (onFileReady) await onFileReady(file, resumeRecord)
      setSelected(resumeRecord)
      setMode('resume')
    } catch (e) {
      setError(e.message || 'Parsing failed')
    } finally {
      setParsing(false)
    }
  }

  const selectExisting = async (resume) => {
    setOpen(false)
    setSelected(resume)
    setMode('resume')
    setError('')
    // Download the stored file and re-parse it
    setParsing(true)
    try {
      const token = localStorage.getItem('ts_token')
      const res = await fetch(`/api/resumes/${resume.id}/download`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) throw new Error('Could not download resume')
      const blob = await res.blob()
      const file = new File([blob], resume.file_name || 'resume.pdf', { type: blob.type })
      if (onFileReady) await onFileReady(file, resume)
    } catch (e) {
      setError(e.message || 'Could not parse selected resume')
    } finally {
      setParsing(false)
    }
  }

  const switchToProfile = () => {
    setMode('profile')
    setSelected(null)
    if (onSkillsReady) onSkillsReady(null) // null = use profile
  }

  const busy = uploading || parsing

  return (
    <div className="bg-white border border-gray-100 rounded-xl p-4 shadow-sm mb-5">
      <div className="flex flex-wrap items-center gap-3">
        {/* Mode toggle */}
        <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs font-semibold">
          <button
            onClick={switchToProfile}
            className={`px-3 py-2 transition ${mode === 'profile' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            My Profile
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className={`px-3 py-2 transition ${mode === 'resume' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            Upload {label}
          </button>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx"
          className="hidden"
          onChange={e => handleFileUpload(e.target.files[0])}
        />

        {/* Upload button */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-dashed border-purple-300 text-purple-700 hover:bg-purple-50 transition disabled:opacity-50"
        >
          {busy ? <Loader size={12} className="animate-spin" /> : <Upload size={12} />}
          {uploading ? 'Uploading…' : parsing ? 'Analysing…' : 'Upload New'}
        </button>

        {/* Select existing */}
        {resumes.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setOpen(o => !o)}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            >
              <FileText size={12} />
              {selected ? (selected.label || selected.file_name) : 'Select Saved Resume'}
              <ChevronDown size={11} />
            </button>
            {open && (
              <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1">
                {resumes.map(r => (
                  <button
                    key={r.id}
                    onClick={() => selectExisting(r)}
                    className="w-full text-left px-4 py-2.5 text-xs hover:bg-purple-50 hover:text-purple-700 transition flex items-center gap-2"
                  >
                    <FileText size={11} className="text-gray-400 flex-shrink-0" />
                    <span className="truncate">{r.label || r.file_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Status indicator */}
        {mode === 'resume' && selected && !busy && (
          <div className="flex items-center gap-1.5 text-xs text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-full">
            <CheckCircle size={11} />
            <span className="truncate max-w-[140px]">{selected.label || selected.file_name}</span>
            <button onClick={switchToProfile} className="ml-1 text-green-500 hover:text-green-700">
              <X size={10} />
            </button>
          </div>
        )}
        {mode === 'profile' && (
          <span className="text-xs text-gray-500 bg-gray-50 px-3 py-1.5 rounded-full border border-gray-100">
            Using saved profile skills
          </span>
        )}
      </div>

      {/* Drag-drop zone (shown only if no resumes yet) */}
      {resumes.length === 0 && !busy && (
        <div
          ref={dropRef}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); handleFileUpload(e.dataTransfer.files[0]) }}
          onClick={() => fileRef.current?.click()}
          className="mt-3 border-2 border-dashed border-gray-200 hover:border-purple-300 rounded-lg p-4 text-center cursor-pointer transition"
        >
          <Upload size={18} className="mx-auto text-gray-400 mb-1" />
          <p className="text-xs text-gray-500">Drop your resume here or click to upload — PDF or DOCX</p>
        </div>
      )}

      {error && (
        <div className="mt-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
          <X size={11} /> {error}
        </div>
      )}
    </div>
  )
}
