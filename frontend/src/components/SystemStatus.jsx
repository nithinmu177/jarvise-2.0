/**
 * SystemStatus.jsx — Live system metrics panel
 */
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Cpu, MemoryStick, HardDrive, Wifi, WifiOff } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'
import axios from 'axios'

function MetricBar({ label, value, color = 'var(--cyan)', icon: Icon }) {
  const num = parseFloat(value) || 0
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {Icon && <Icon size={11} color={color} />}
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)', letterSpacing: '0.1em' }}>
            {label}
          </span>
        </div>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, color, textShadow: `0 0 8px ${color}` }}>
          {value}
        </span>
      </div>
      <div style={{ height: 3, background: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(num, 100)}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ height: '100%', background: color, boxShadow: `0 0 6px ${color}`, borderRadius: 2 }}
        />
      </div>
    </div>
  )
}

export default function SystemStatus() {
  const { connected, systemInfo } = useJarvisStore()
  const [time, setTime] = useState(new Date())
  const [metrics, setMetrics] = useState({ cpu: '—', ram: '—', disk: '—' })

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  // Poll system info every 10s
  useEffect(() => {
    const fetch = async () => {
      try {
        const { data } = await axios.get('/api/system')
        const info = data.info || ''
        const cpu  = info.match(/CPU:\s*([\d.]+)%/)?.[1] ?? '—'
        const ram  = info.match(/RAM:\s*([\d.]+)%/)?.[1] ?? '—'
        const disk = info.match(/Disk:\s*([\d.]+)%/)?.[1] ?? '—'
        setMetrics({ cpu, ram, disk })
      } catch { /* backend offline */ }
    }
    fetch()
    const id = setInterval(fetch, 10000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="panel panel-accent" style={{ padding: '20px 18px' }}>
      <div className="bracket-tl" /><div className="bracket-tr" />
      <div className="bracket-bl" /><div className="bracket-br" />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--text-secondary)' }}>
          SYS STATUS
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={`status-dot ${connected ? '' : 'offline'}`} />
          {connected
            ? <Wifi size={11} color="var(--green)" />
            : <WifiOff size={11} color="var(--red)" />}
        </div>
      </div>

      {/* Live clock */}
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700,
          color: 'var(--cyan)', textShadow: 'var(--glow-sm)', letterSpacing: '0.05em',
        }}>
          {time.toLocaleTimeString('en-US', { hour12: false })}
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)', marginTop: 3 }}>
          {time.toLocaleDateString('en-US', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
        </div>
      </div>

      {/* Metrics */}
      <MetricBar label="CPU" value={metrics.cpu !== '—' ? `${metrics.cpu}%` : '—'} icon={Cpu}
        color={parseFloat(metrics.cpu) > 80 ? 'var(--red)' : 'var(--cyan)'} />
      <MetricBar label="RAM" value={metrics.ram !== '—' ? `${metrics.ram}%` : '—'} icon={MemoryStick}
        color={parseFloat(metrics.ram) > 85 ? 'var(--orange)' : 'var(--blue)'} />
      <MetricBar label="DISK" value={metrics.disk !== '—' ? `${metrics.disk}%` : '—'} icon={HardDrive}
        color="var(--purple)" />

      {/* Status */}
      <div style={{
        marginTop: 14, padding: '8px 12px', borderRadius: 'var(--radius-sm)',
        background: connected ? 'rgba(0,255,136,0.06)' : 'rgba(255,51,102,0.06)',
        border: `1px solid ${connected ? 'rgba(0,255,136,0.15)' : 'rgba(255,51,102,0.15)'}`,
        fontFamily: 'var(--font-mono)', fontSize: 10,
        color: connected ? 'var(--green)' : 'var(--red)',
        textAlign: 'center', letterSpacing: '0.1em',
      }}>
        {connected ? '● JARVIES ONLINE' : '○ BACKEND OFFLINE'}
      </div>
    </div>
  )
}
