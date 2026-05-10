/**
 * SystemOverview.jsx — Left HUD Panel
 * Displays CPU, RAM, Battery, and Health
 */
import { motion } from 'framer-motion'
import { Cpu, Zap, Database, Activity } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

export default function SystemOverview() {
  const { systemInfo } = useJarvisStore()

  if (!systemInfo) return null

  const stats = [
    { label: 'CPU', val: systemInfo.cpu || 0, icon: <Cpu size={14}/>, color: 'var(--cyan)' },
    { label: 'RAM', val: systemInfo.ram_used || 0, icon: <Activity size={14}/>, color: 'var(--blue)' },
    { label: 'BATTERY', val: systemInfo.battery || 0, icon: <Zap size={14}/>, color: 'var(--green)' },
    { label: 'STORAGE', val: systemInfo.disk || 0, icon: <Database size={14}/>, color: 'var(--text-dim)' },
  ]

  return (
    <div className="hud-panel" style={{ padding: 16 }}>
      <div className="hud-header">
        <span>System Overview</span>
        <Activity size={12} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        {/* CPU Circle Chart (Large) */}
        <div style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: 20, marginBottom: 10 }}>
          <div style={{ position: 'relative', width: 80, height: 80 }}>
            <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="50" cy="50" r="45" fill="none" stroke="var(--border)" strokeWidth="4" />
              <motion.circle
                cx="50" cy="50" r="45" fill="none" stroke="var(--cyan)" strokeWidth="4"
                strokeDasharray="283"
                initial={{ strokeDashoffset: 283 }}
                animate={{ strokeDashoffset: 283 - (283 * (systemInfo.cpu || 0)) / 100 }}
                transition={{ duration: 1 }}
                strokeLinecap="round"
                style={{ filter: 'drop-shadow(0 0 5px var(--cyan))' }}
              />
            </svg>
            <div style={{
              position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center'
            }}>
              <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--cyan)' }}>{systemInfo.cpu}%</span>
              <span style={{ fontSize: 8, color: 'var(--text-dim)', letterSpacing: '0.1em' }}>CPU</span>
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>
              RAM USAGE
            </div>
            <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
              <motion.div
                animate={{ width: `${systemInfo.ram_used}%` }}
                style={{ height: '100%', background: 'var(--blue)', boxShadow: '0 0 8px var(--blue)' }}
              />
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-dim)', marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
              <span>7.2 / 15.8 GB</span>
              <span>{systemInfo.ram_used}%</span>
            </div>
          </div>
        </div>

        {/* Other stats */}
        {stats.slice(2).map((s, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9, color: 'var(--text-dim)' }}>
              {s.icon} <span>{s.label}</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
              {s.val}%
            </div>
            <div style={{ height: 2, background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
              <motion.div
                animate={{ width: `${s.val}%` }}
                style={{ height: '100%', background: s.color }}
              />
            </div>
          </div>
        ))}
      </div>

      <div style={{
        marginTop: 20, padding: '10px 0', borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 8
      }}>
        <div className="status-dot" />
        <span style={{ fontSize: 9, letterSpacing: '0.1em', color: 'var(--green)' }}>
          ALL SYSTEMS OPERATIONAL
        </span>
      </div>
    </div>
  )
}
