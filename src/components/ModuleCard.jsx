import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

const STATUS_STYLES = {
  available: 'bg-green-50 text-green-700 border border-green-200',
  'coming-soon': 'bg-amber-50 text-amber-700 border border-amber-200',
  beta: 'bg-blue-50 text-blue-700 border border-blue-200',
  new: 'bg-purple-50 text-purple-700 border border-purple-200',
  pro: 'bg-gradient-to-r from-purple-100 to-pink-100 text-purple-700 border border-purple-200',
}

const STATUS_LABELS = {
  available: 'Available',
  'coming-soon': 'Coming Soon',
  beta: 'Beta',
  new: 'New',
  pro: 'Pro',
}

const gradients = {
  purple: 'from-purple-500 to-indigo-600',
  blue: 'from-blue-500 to-cyan-600',
  pink: 'from-pink-500 to-rose-600',
  orange: 'from-orange-500 to-amber-600',
  green: 'from-emerald-500 to-teal-600',
  indigo: 'from-indigo-500 to-purple-600',
}

export default function ModuleCard({
  icon: Icon,
  title,
  description,
  status = 'available',
  accentColor = 'purple',
  path,
  stats,
  tag,
}) {
  const content = (
    <div className={`bg-white rounded-xl border border-gray-100 p-5 h-full flex flex-col card-hover group ${status !== 'available' ? 'opacity-80' : ''}`}>
      {/* Icon + status row */}
      <div className="flex items-start justify-between mb-4">
        <div className={`w-11 h-11 bg-gradient-to-br ${gradients[accentColor]} rounded-xl flex items-center justify-center shadow-sm`}>
          <Icon size={20} className="text-white" />
        </div>
        <div className="flex items-center gap-2">
          {tag && (
            <span className="text-xs font-medium bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-100">
              {tag}
            </span>
          )}
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLES[status]}`}>
            {STATUS_LABELS[status]}
          </span>
        </div>
      </div>

      {/* Title & description */}
      <h3 className="font-bold text-gray-900 text-sm mb-1.5 group-hover:text-purple-700 transition-colors">
        {title}
      </h3>
      <p className="text-xs text-gray-500 leading-relaxed flex-1">
        {description}
      </p>

      {/* Stats */}
      {stats && (
        <div className="mt-3 pt-3 border-t border-gray-50 flex items-center gap-4">
          {stats.map(s => (
            <div key={s.label}>
              <p className="text-sm font-bold text-gray-900">{s.value}</p>
              <p className="text-xs text-gray-500">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* CTA */}
      {path && status === 'available' && (
        <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-purple-600 group-hover:gap-2 transition-all">
          <span>Open module</span>
          <ArrowRight size={13} />
        </div>
      )}
      {status !== 'available' && (
        <div className="mt-4 text-xs text-gray-400 font-medium">
          🔒 Unlock soon
        </div>
      )}
    </div>
  )

  return path && status === 'available'
    ? <Link to={path} className="block h-full">{content}</Link>
    : <div className="block h-full">{content}</div>
}
