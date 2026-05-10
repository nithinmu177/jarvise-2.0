/**
 * ProjectTracking.jsx — Right HUD Panel
 * Tracking Nitin's active projects
 */
import { motion } from 'framer-motion'
import { Folder, ArrowUpRight } from 'lucide-react'

export default function ProjectTracking() {
  const projects = [
    { name: 'AI Assistant', progress: 80 },
    { name: 'Personal Website', progress: 60 },
    { name: 'Jarvis OS', progress: 45 },
    { name: 'Automation Scripts', progress: 70 },
  ]

  return (
    <div className="hud-panel" style={{ padding: 16 }}>
      <div className="hud-header">
        <span>Projects</span>
        <span style={{ fontSize: 9, cursor: 'pointer', opacity: 0.7 }}>View All</span>
      </div>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {projects.map((p, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ 
              width: 32, height: 32, borderRadius: 4, background: 'rgba(0,119,255,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(0,119,255,0.2)'
            }}>
              <Folder size={14} color="var(--blue)" />
            </div>
            
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{p.name}</span>
                <span style={{ fontSize: 9, color: 'var(--text-dim)', cursor: 'pointer' }}>Update</span>
              </div>
              <div style={{ height: 2, background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${p.progress}%` }}
                  transition={{ duration: 1, delay: i * 0.1 }}
                  style={{ height: '100%', background: 'var(--cyan)' }}
                />
              </div>
              <div style={{ fontSize: 8, color: 'var(--text-dim)', marginTop: 4 }}>
                Progress: {p.progress}%
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
