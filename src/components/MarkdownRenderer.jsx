/**
 * MarkdownRenderer.jsx – Shared markdown renderer for all AI responses in CareerNova.
 *
 * Renders:
 *   ## Heading 2        → <h2> bold section heading
 *   ### Heading 3       → <h3> sub-heading
 *   **bold**            → <strong>
 *   *italic*            → <em>
 *   `code`              → inline code chip
 *   ```lang ... ```     → code block
 *   - item / • item     → bullet list
 *   1. item             → ordered list
 *   | table | cells |   → table (basic)
 *   [text](url)         → link
 *   ---                 → horizontal divider
 *   blank line          → paragraph break
 *
 * Props:
 *   content   {string}  – raw markdown/text from AI
 *   className {string}  – extra wrapper classes (default: 'text-sm leading-relaxed')
 *   compact   {boolean} – use smaller text (text-xs) for chat bubbles
 */
export default function MarkdownRenderer({ content = '', className = '', compact = false }) {
  if (!content) return null

  const baseText = compact ? 'text-xs' : 'text-sm'
  const wrapClass = `${baseText} leading-relaxed space-y-1 ${className}`

  // ── Inline formatter: bold, italic, code, links ──────────────────────────
  const inline = (text) => {
    return text
      .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-gray-900">$1</strong>')
      .replace(/\*(.+?)\*/g, '<em class="italic text-gray-700">$1</em>')
      .replace(/`([^`]+)`/g,
        '<code class="bg-gray-100 text-purple-700 px-1 py-0.5 rounded font-mono text-xs">$1</code>')
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
        '<a href="$2" target="_blank" rel="noreferrer" class="text-purple-600 underline hover:text-purple-800">$1</a>'
      )
  }

  // ── Parse lines into element groups ──────────────────────────────────────
  const lines = content.split('\n')
  const elements = []
  let i = 0
  let key = 0

  const nextKey = () => key++

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    // ── Code block ──────────────────────────────────────────────────────────
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      elements.push(
        <pre
          key={nextKey()}
          className="bg-gray-900 text-green-300 rounded-lg p-3 my-2 text-xs font-mono overflow-x-auto whitespace-pre-wrap border border-gray-700"
        >
          {lang && (
            <span className="block text-gray-500 text-xs mb-1 font-sans">{lang}</span>
          )}
          {codeLines.join('\n')}
        </pre>
      )
      i++
      continue
    }

    // ── Horizontal rule ──────────────────────────────────────────────────────
    if (/^---+$/.test(trimmed)) {
      elements.push(<hr key={nextKey()} className="border-gray-200 my-2" />)
      i++
      continue
    }

    // ── H2 heading ───────────────────────────────────────────────────────────
    if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3)
      elements.push(
        <h2
          key={nextKey()}
          className="font-bold text-gray-900 text-sm mt-3 mb-1 pb-0.5 border-b border-gray-100"
          dangerouslySetInnerHTML={{ __html: inline(text) }}
        />
      )
      i++
      continue
    }

    // ── H3 heading ───────────────────────────────────────────────────────────
    if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4)
      elements.push(
        <h3
          key={nextKey()}
          className="font-semibold text-gray-800 text-xs uppercase tracking-wide mt-2 mb-1"
          dangerouslySetInnerHTML={{ __html: inline(text) }}
        />
      )
      i++
      continue
    }

    // ── H1 heading (treat as H2) ─────────────────────────────────────────────
    if (trimmed.startsWith('# ')) {
      const text = trimmed.slice(2)
      elements.push(
        <h2
          key={nextKey()}
          className="font-bold text-gray-900 text-sm mt-3 mb-1 pb-0.5 border-b border-gray-100"
          dangerouslySetInnerHTML={{ __html: inline(text) }}
        />
      )
      i++
      continue
    }

    // ── Table (| col | col |) ─────────────────────────────────────────────────
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableRows = []
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableRows.push(lines[i].trim())
        i++
      }
      // Skip separator row (|---|---|)
      const dataRows = tableRows.filter(r => !/^\|[\s\-:|]+\|$/.test(r))
      if (dataRows.length > 0) {
        const headers = dataRows[0].slice(1, -1).split('|').map(c => c.trim())
        const bodyRows = dataRows.slice(1)
        elements.push(
          <div key={nextKey()} className="overflow-x-auto my-2">
            <table className="w-full text-xs border-collapse border border-gray-200 rounded-lg">
              <thead>
                <tr className="bg-purple-50">
                  {headers.map((h, hi) => (
                    <th
                      key={hi}
                      className="border border-gray-200 px-3 py-1.5 text-left font-semibold text-gray-700"
                      dangerouslySetInnerHTML={{ __html: inline(h) }}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => {
                  const cells = row.slice(1, -1).split('|').map(c => c.trim())
                  return (
                    <tr key={ri} className={ri % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      {cells.map((cell, ci) => (
                        <td
                          key={ci}
                          className="border border-gray-200 px-3 py-1.5 text-gray-700"
                          dangerouslySetInnerHTML={{ __html: inline(cell) }}
                        />
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      }
      continue
    }

    // ── Bullet list (collect consecutive bullets) ─────────────────────────────
    if (/^(\s*[-•*]\s)/.test(line)) {
      const bullets = []
      while (i < lines.length && /^(\s*[-•*]\s)/.test(lines[i])) {
        const text = lines[i].replace(/^\s*[-•*]\s/, '').trim()
        bullets.push(text)
        i++
      }
      elements.push(
        <ul key={nextKey()} className="space-y-0.5 ml-1">
          {bullets.map((b, bi) => (
            <li key={bi} className="flex items-start gap-2">
              <span className="text-purple-500 mt-0.5 flex-shrink-0 font-bold">•</span>
              <span dangerouslySetInnerHTML={{ __html: inline(b) }} />
            </li>
          ))}
        </ul>
      )
      continue
    }

    // ── Ordered list (collect consecutive items) ──────────────────────────────
    if (/^\d+\.\s/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        const match = lines[i].trim().match(/^(\d+)\.\s(.*)/)
        if (match) items.push({ num: match[1], text: match[2] })
        i++
      }
      elements.push(
        <ol key={nextKey()} className="space-y-0.5 ml-1">
          {items.map((it, oi) => (
            <li key={oi} className="flex items-start gap-2">
              <span className="text-purple-600 font-bold flex-shrink-0 min-w-[1.25rem]">{it.num}.</span>
              <span dangerouslySetInnerHTML={{ __html: inline(it.text) }} />
            </li>
          ))}
        </ol>
      )
      continue
    }

    // ── Empty line → paragraph spacing ───────────────────────────────────────
    if (!trimmed) {
      elements.push(<div key={nextKey()} className="h-1" />)
      i++
      continue
    }

    // ── Plain paragraph / bold-only lines ────────────────────────────────────
    const isHeadingLine = trimmed.startsWith('**') && trimmed.endsWith('**') && !trimmed.slice(2, -2).includes('**')
    elements.push(
      <p
        key={nextKey()}
        className={isHeadingLine ? 'font-semibold text-gray-900 mt-2' : 'text-gray-700'}
        dangerouslySetInnerHTML={{ __html: inline(trimmed) }}
      />
    )
    i++
  }

  return <div className={wrapClass}>{elements}</div>
}
