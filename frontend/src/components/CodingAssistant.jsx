/**
 * CodingAssistant.jsx — Left HUD Panel
 * Live code and debugging status
 */
import { Code, Bug, Play } from 'lucide-react'

export default function CodingAssistant() {
  const codeSnippet = `def optimize_code(data):
    result = []
    for i in data:
        if i % 2 == 0:
            result.append(i * 2)
        else:
            result.append(i + 3)
    return result`

  return (
    <div className="hud-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div className="hud-header">
        <span>Coding Assistant</span>
        <Code size={12} />
      </div>

      <div style={{ flex: 1, padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Editor Window */}
        <div style={{ 
          flex: 1, background: '#000810', border: '1px solid var(--border)', 
          borderRadius: 4, padding: 10, fontFamily: 'var(--font-mono)', fontSize: 11,
          position: 'relative', overflow: 'hidden'
        }}>
          <div style={{ position: 'absolute', top: 10, right: 10, padding: '2px 8px', background: 'var(--blue-dim)', border: '1px solid var(--blue)', borderRadius: 4, fontSize: 8, color: 'var(--blue)' }}>
            PYTHON
          </div>
          
          <pre style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {codeSnippet.split('\n').map((line, i) => (
              <div key={i} style={{ display: 'flex', gap: 12 }}>
                <span style={{ color: 'var(--text-dim)', width: 16, textAlign: 'right' }}>{i + 1}</span>
                <span style={{ color: line.includes('def') ? 'var(--cyan)' : line.includes('if') || line.includes('else') || line.includes('for') ? '#ff79c6' : 'inherit' }}>
                  {line}
                </span>
              </div>
            ))}
          </pre>
        </div>

        {/* Status Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />
            <span style={{ fontSize: 9, color: 'var(--green)', fontWeight: 700 }}>Debugging completed</span>
          </div>
          <button style={{ 
            background: 'transparent', border: '1px solid var(--border-bright)', 
            color: 'var(--text-primary)', padding: '4px 10px', borderRadius: 4, 
            fontSize: 9, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
          }}>
            Open in Editor
          </button>
        </div>
      </div>
    </div>
  )
}
