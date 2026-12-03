import Navbar from '../components/Navbar'
import Button from '../components/Button'
import {
  ArrowRight, Sparkles, FileText, Briefcase, Users,
  TrendingUp, Award, CheckCircle, Star, Zap, ChevronRight,
  Bot, Brain, Rocket
} from 'lucide-react'

// ─── HERO DASHBOARD PREVIEW (right side mockup) ───────────────────────────
function DashboardPreview() {
  return (
    <div className="relative">
      {/* Glow */}
      <div className="absolute -inset-4 bg-gradient-to-r from-purple-200 to-blue-200 rounded-3xl blur-2xl opacity-40" />

      <div className="relative bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden w-full max-w-sm">
        {/* Header bar */}
        <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white/40" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/40" />
            <span className="w-2.5 h-2.5 rounded-full bg-white/40" />
          </div>
          <span className="text-white text-xs font-semibold ml-2 flex items-center gap-1.5">
            <Zap size={11} className="text-yellow-300" /> Career Companion Dashboard
          </span>
        </div>

        <div className="p-4 space-y-3">
          {/* AI engine status */}
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-xs font-semibold text-green-700">AI Engine Ready</span>
            </div>
            <span className="text-xs text-green-600">All systems operational</span>
          </div>

          {/* Career score */}
          <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-3 border border-purple-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-700">Career Readiness Score</span>
              <span className="text-lg font-bold text-purple-700">78/100</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div className="bg-gradient-to-r from-purple-600 to-indigo-600 h-1.5 rounded-full" style={{ width: '78%' }} />
            </div>
            <p className="text-xs text-gray-500 mt-1.5">+5 pts this week · Keep going!</p>
          </div>

          {/* Mini module cards */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: FileText, label: 'Resume Builder', color: 'purple', pct: 85 },
              { icon: Briefcase, label: 'Job Matching', color: 'blue', pct: 62 },
              { icon: Users, label: 'Interview Prep', color: 'pink', pct: 40 },
              { icon: Brain, label: 'AI Mentor', color: 'orange', pct: 91 },
            ].map(m => {
              const Icon = m.icon
              const colors = {
                purple: 'bg-purple-100 text-purple-600',
                blue: 'bg-blue-100 text-blue-600',
                pink: 'bg-pink-100 text-pink-600',
                orange: 'bg-orange-100 text-orange-600',
              }
              return (
                <div key={m.label} className="bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                  <div className={`w-6 h-6 rounded-md ${colors[m.color]} flex items-center justify-center mb-1.5`}>
                    <Icon size={12} />
                  </div>
                  <p className="text-xs font-semibold text-gray-800 leading-tight">{m.label}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{m.pct}% complete</p>
                </div>
              )
            })}
          </div>

          {/* AI mentor button */}
          <button className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-semibold py-2.5 rounded-lg flex items-center justify-center gap-2 hover:from-purple-700 hover:to-indigo-700 transition">
            <Bot size={13} />
            Ask AI Mentor
            <ArrowRight size={12} />
          </button>
        </div>
      </div>

      {/* Floating badge */}
      <div className="absolute -right-4 top-16 bg-white rounded-xl shadow-lg border border-gray-100 p-3 flex items-center gap-2">
        <div className="w-7 h-7 bg-green-100 rounded-lg flex items-center justify-center">
          <CheckCircle size={14} className="text-green-600" />
        </div>
        <div>
          <p className="text-xs font-bold text-gray-900">Job Applied!</p>
          <p className="text-xs text-gray-500">Google · SWE II</p>
        </div>
      </div>

      {/* Floating badge 2 */}
      <div className="absolute -left-6 bottom-16 bg-white rounded-xl shadow-lg border border-gray-100 p-3 flex items-center gap-2">
        <div className="w-7 h-7 bg-purple-100 rounded-lg flex items-center justify-center">
          <Star size={14} className="text-purple-600 fill-purple-600" />
        </div>
        <div>
          <p className="text-xs font-bold text-gray-900">Interview Score</p>
          <p className="text-xs text-purple-600 font-semibold">9.2 / 10</p>
        </div>
      </div>
    </div>
  )
}

// ─── FEATURES ──────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: FileText,
    color: 'purple',
    title: 'AI Resume Builder',
    description: 'Generate ATS-optimized resumes tailored to each job description in seconds.',
  },
  {
    icon: Briefcase,
    color: 'blue',
    title: 'Smart Job Matching',
    description: 'Get matched with opportunities that align perfectly with your skills and goals.',
  },
  {
    icon: Users,
    color: 'pink',
    title: 'Interview Simulator',
    description: 'Practice with AI-powered mock interviews and receive instant feedback.',
  },
  {
    icon: Brain,
    color: 'orange',
    title: 'AI Career Mentor',
    description: 'Get personalized career advice from your always-available AI career coach.',
  },
  {
    icon: TrendingUp,
    color: 'green',
    title: 'Skill Gap Analysis',
    description: 'Identify missing skills and get a custom learning roadmap to close the gap.',
  },
  {
    icon: Award,
    color: 'indigo',
    title: 'Certification Tracker',
    description: 'Track your learning progress and certifications in one organised place.',
  },
]

// ─── HOW IT WORKS ──────────────────────────────────────────────────────────
const STEPS = [
  { step: '01', title: 'Create Your Profile', desc: 'Tell us about your background, skills, and career goals.' },
  { step: '02', title: 'Get Your AI Analysis', desc: 'Our AI engine analyses your profile and identifies gaps and opportunities.' },
  { step: '03', title: 'Follow Your Roadmap', desc: 'Execute a personalised action plan — from resume to offer letter.' },
]

// ─── SOCIAL PROOF ──────────────────────────────────────────────────────────
const TESTIMONIALS = [
  {
    name: 'Sarah Chen',
    role: 'Software Engineer @ Google',
    avatar: 'SC',
    text: 'CareerNova helped me land my dream job in 6 weeks. The resume builder and interview prep are absolutely incredible.',
  },
  {
    name: 'Marcus Johnson',
    role: 'Product Manager @ Stripe',
    avatar: 'MJ',
    text: 'The AI mentor gave me career advice I never got from real mentors. It is like having a 24/7 career coach in your pocket.',
  },
  {
    name: 'Priya Patel',
    role: 'Data Scientist @ Meta',
    avatar: 'PP',
    text: 'I went from 0 interviews to 5 offers in 2 months. The job matching and skill analysis features are game-changers.',
  },
]

// ─── STATS ─────────────────────────────────────────────────────────────────
const STATS = [
  { value: '50K+', label: 'Active Users' },
  { value: '94%', label: 'Placement Rate' },
  { value: '3.2x', label: 'Faster Job Search' },
  { value: '4.9★', label: 'User Rating' },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* ── HERO ─────────────────────────────────────────────────────── */}
      <section className="pt-24 pb-20 bg-mesh-gradient overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left copy */}
            <div className="text-center lg:text-left">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 bg-purple-50 border border-purple-200 text-purple-700 text-xs font-semibold px-4 py-2 rounded-full mb-6">
                <Sparkles size={13} className="text-purple-500" />
                AI-Powered Career Acceleration
                <ChevronRight size={13} />
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-6">
                Accelerate Your Career With{' '}
                <span className="text-gradient-purple">CareerNova</span>
              </h1>

              <p className="text-lg text-gray-600 leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
                Your all-in-one AI platform for resume building, job matching, interview prep, and personalised career mentorship. Land your dream job faster than ever before.
              </p>

              {/* CTA buttons */}
              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-10">
                <Button to="/dashboard" variant="gradient" size="lg" icon={Rocket}>
                  Get Started Free
                </Button>
                <Button href="#how-it-works" variant="secondary" size="lg">
                  See How It Works
                </Button>
              </div>

              {/* Trust row */}
              <div className="flex items-center gap-6 justify-center lg:justify-start text-sm text-gray-500">
                {['No credit card required', 'Free forever plan', 'Cancel anytime'].map(t => (
                  <span key={t} className="flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-green-500" />
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Right dashboard preview */}
            <div className="flex justify-center lg:justify-end">
              <DashboardPreview />
            </div>
          </div>

          {/* Stats strip */}
          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-6">
            {STATS.map(s => (
              <div key={s.label} className="text-center">
                <p className="text-3xl font-extrabold text-gray-900 mb-1">{s.value}</p>
                <p className="text-sm text-gray-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────────────── */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="inline-block bg-purple-50 text-purple-700 text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-purple-100">
              FEATURES
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">
              Everything You Need to <span className="text-gradient-purple">Land Your Dream Job</span>
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              A complete AI-powered career toolkit designed to give you the unfair advantage in today&apos;s competitive job market.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(f => {
              const Icon = f.icon
              const gradients = {
                purple: 'from-purple-500 to-indigo-600',
                blue: 'from-blue-500 to-cyan-600',
                pink: 'from-pink-500 to-rose-600',
                orange: 'from-orange-500 to-amber-600',
                green: 'from-emerald-500 to-teal-600',
                indigo: 'from-indigo-500 to-purple-600',
              }
              return (
                <div key={f.title} className="bg-white border border-gray-100 rounded-xl p-6 card-hover shadow-sm">
                  <div className={`w-12 h-12 bg-gradient-to-br ${gradients[f.color]} rounded-xl flex items-center justify-center mb-4 shadow-sm`}>
                    <Icon size={22} className="text-white" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-base mb-2">{f.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{f.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="inline-block bg-blue-50 text-blue-700 text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-blue-100">
              HOW IT WORKS
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">
              Three Simple Steps to <span className="text-gradient-purple">Career Success</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map((s, i) => (
              <div key={s.step} className="text-center relative">
                {i < STEPS.length - 1 && (
                  <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-px border-t-2 border-dashed border-purple-200" />
                )}
                <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-indigo-100 rounded-full flex items-center justify-center mx-auto mb-5 border-2 border-purple-200">
                  <span className="text-2xl font-extrabold text-purple-700">{s.step}</span>
                </div>
                <h3 className="font-bold text-gray-900 text-lg mb-2">{s.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-12">
            <Button to="/dashboard" variant="gradient" size="lg" icon={Zap}>
              Start Your Journey Now
            </Button>
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ─────────────────────────────────────────────── */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <span className="inline-block bg-pink-50 text-pink-700 text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-pink-100">
              TESTIMONIALS
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 mb-4">
              Loved by Career Builders <span className="text-gradient-purple">Worldwide</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="bg-white border border-gray-100 rounded-xl p-6 shadow-sm card-hover">
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} className="text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                <p className="text-gray-700 text-sm leading-relaxed mb-5 italic">&ldquo;{t.text}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">{t.avatar}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{t.name}</p>
                    <p className="text-xs text-gray-500">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ───────────────────────────────────────────────── */}
      <section className="py-20 bg-gradient-to-r from-purple-600 to-indigo-600">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-white/20 text-white text-xs font-bold px-4 py-2 rounded-full mb-6">
            <Sparkles size={13} />
            Join 50,000+ career builders
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-5">
            Ready to Accelerate Your Career?
          </h2>
          <p className="text-purple-100 text-lg mb-8 max-w-xl mx-auto">
            Start for free today. No credit card required. See results in your first week.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button to="/dashboard" variant="secondary" size="lg" icon={Rocket}>
              Get Started Free
            </Button>
            <Button href="#features" size="lg" className="bg-white/20 hover:bg-white/30 text-white border border-white/30">
              Explore Features
            </Button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────── */}
      <footer className="bg-gray-900 text-gray-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-lg flex items-center justify-center">
                  <Zap size={13} className="text-white" />
                </div>
                <span className="font-bold text-white">CareerNova</span>
              </div>
              <p className="text-xs leading-relaxed">AI-powered career acceleration for the modern professional.</p>
            </div>
            {[
              { title: 'Product', links: ['Features', 'Pricing', 'Roadmap', 'Changelog'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Contact'] },
              { title: 'Legal', links: ['Privacy', 'Terms', 'Cookies', 'Security'] },
            ].map(col => (
              <div key={col.title}>
                <h4 className="text-white font-semibold text-sm mb-3">{col.title}</h4>
                <ul className="space-y-2">
                  {col.links.map(l => (
                    <li key={l}><a href="#" className="text-xs hover:text-white transition">{l}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs">© 2026 CareerNova. All rights reserved.</p>
            <p className="text-xs flex items-center gap-1.5">
              Built with <span className="text-purple-400">♥</span> for ambitious professionals
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
