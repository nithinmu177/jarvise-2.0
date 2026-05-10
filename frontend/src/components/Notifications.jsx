/**
 * Notifications.jsx — Right HUD Panel
 * Real-time system updates
 */
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Code, Database, RefreshCcw, Clock } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

export default function Notifications() {
  const { notifications } = useJarvisStore()

  const mockNotifications = [
    { type: 'code', text: 'Project Update: AI Assistant v1.3.0 is now live', time: '2m ago', icon: <Code size={14}/> },
    { type: 'system', text: 'System Update: All modules are up to date', time: '15m ago', icon: <RefreshCcw size={14}/> },
    { type: 'task', text: 'Meeting Reminder: Project discussion at 7:00 PM', time: '1h ago', icon: <Clock size={14}/> },
    { type: 'backup', text: 'Backup Completed: Files backed up successfully', time: '2h ago', icon: <Database size={14}/> },
  ]

  const list = notifications.length > 0 ? notifications : mockNotifications

  return (
    <div className="hud-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div className="hud-header">
        <span>Notifications</span>
        <span style={{ fontSize: 9, cursor: 'pointer', opacity: 0.7 }}>Mark all as read</span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <AnimatePresence initial={false}>
          {list.map((n, i) => (
            <motion.div
              key={n.id || i}
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              style={{
                display: 'flex', gap: 12, padding: '10px',
                background: 'rgba(0,119,255,0.05)', borderRadius: 4,
                borderLeft: '2px solid var(--blue)'
              }}
            >
              <div style={{ 
                width: 24, height: 24, borderRadius: '50%', background: 'var(--blue-dim)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--blue)'
              }}>
                {n.icon || <Bell size={12}/>}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: 'var(--text-primary)', lineHeight: 1.4 }}>{n.text}</div>
                <div style={{ fontSize: 8, color: 'var(--text-dim)', marginTop: 4 }}>{n.time || 'Just now'}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
