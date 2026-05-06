/**
 * Notifications.jsx — Slide-in notification toasts panel
 */
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, CheckCircle, AlertTriangle, Info, X } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

const TYPE_CONFIG = {
  success: { color: 'var(--green)',  bg: 'rgba(0,255,136,0.06)',  border: 'rgba(0,255,136,0.18)',  Icon: CheckCircle },
  warning: { color: 'var(--orange)', bg: 'rgba(255,107,53,0.06)', border: 'rgba(255,107,53,0.18)', Icon: AlertTriangle },
  error:   { color: 'var(--red)',    bg: 'rgba(255,51,102,0.06)', border: 'rgba(255,51,102,0.18)', Icon: X },
  info:    { color: 'var(--cyan)',   bg: 'rgba(0,212,255,0.05)',  border: 'rgba(0,212,255,0.15)', Icon: Info },
}

function NotifItem({ notif, onDismiss }) {
  const { color, bg, border, Icon } = TYPE_CONFIG[notif.type] || TYPE_CONFIG.info
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 30, height: 0 }}
      animate={{ opacity: 1, x: 0, height: 'auto' }}
      exit={{ opacity: 0, x: 30, height: 0 }}
      transition={{ duration: 0.25 }}
      style={{
        display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px',
        background: bg, border: `1px solid ${border}`, borderRadius: 'var(--radius-sm)',
        marginBottom: 5, overflow: 'hidden',
      }}
    >
      <Icon size={11} color={color} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-primary)', lineHeight: 1.4 }}>
        {notif.text}
      </div>
      <button onClick={() => onDismiss(notif.id)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-dim)', padding: 0, flexShrink: 0 }}>
        <X size={10} />
      </button>
    </motion.div>
  )
}

export default function Notifications() {
  const { notifications, addNotification } = useJarvisStore()

  const dismiss = (id) => {
    useJarvisStore.setState((s) => ({
      notifications: s.notifications.filter((n) => n.id !== id),
    }))
  }

  return (
    <div className="panel panel-accent" style={{ padding: '14px', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        <Bell size={12} color="var(--cyan)" />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--text-secondary)' }}>
          NOTIFICATIONS
        </span>
        {notifications.length > 0 && (
          <div style={{
            marginLeft: 'auto', background: 'var(--cyan)', color: '#000',
            borderRadius: 10, fontSize: 9, fontFamily: 'var(--font-display)',
            padding: '1px 6px', fontWeight: 700,
          }}>
            {notifications.length}
          </div>
        )}
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <AnimatePresence>
          {notifications.length === 0 ? (
            <div style={{ opacity: 0.3, textAlign: 'center', paddingTop: 20 }}>
              <Bell size={20} color="var(--text-dim)" />
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', marginTop: 6 }}>
                No notifications
              </div>
            </div>
          ) : (
            notifications.map((n) => (
              <NotifItem key={n.id} notif={n} onDismiss={dismiss} />
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Clear all */}
      {notifications.length > 2 && (
        <button
          onClick={() => useJarvisStore.setState({ notifications: [] })}
          className="btn" style={{ width: '100%', marginTop: 8, fontSize: 9, padding: '6px 0' }}>
          CLEAR ALL
        </button>
      )}
    </div>
  )
}
