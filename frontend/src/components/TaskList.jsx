/**
 * TaskList.jsx — Active task plan display with step progress
 */
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, Circle, Loader, XCircle, Zap } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

const STATUS_ICON = {
  done:     <CheckCircle size={13} color="var(--green)" />,
  running:  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
              <Loader size={13} color="var(--cyan)" />
            </motion.div>,
  failed:   <XCircle size={13} color="var(--red)" />,
  pending:  <Circle size={13} color="var(--text-dim)" />,
}

const STATUS_COLOR = {
  done: 'var(--green)', running: 'var(--cyan)', failed: 'var(--red)', pending: 'var(--text-dim)',
}

function StepItem({ step, index }) {
  const c = STATUS_COLOR[step.status] || 'var(--text-dim)'
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      style={{
        display: 'flex', gap: 10, alignItems: 'flex-start',
        padding: '8px 10px', borderRadius: 'var(--radius-sm)',
        background: step.status === 'running' ? 'rgba(0,212,255,0.05)' : 'transparent',
        border: step.status === 'running' ? '1px solid rgba(0,212,255,0.12)' : '1px solid transparent',
        marginBottom: 4, transition: 'all 0.2s',
      }}
    >
      <div style={{ flexShrink: 0, marginTop: 1 }}>{STATUS_ICON[step.status] || STATUS_ICON.pending}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: c, lineHeight: 1.4 }}>
          {step.description}
        </div>
        {step.result && step.status === 'done' && (
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)', marginTop: 2, opacity: 0.7 }}>
            ↳ {String(step.result).slice(0, 80)}{String(step.result).length > 80 ? '…' : ''}
          </div>
        )}
        {step.error && (
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--red)', marginTop: 2 }}>
            ✕ {step.error}
          </div>
        )}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-dim)', flexShrink: 0 }}>
        #{step.step_id}
      </div>
    </motion.div>
  )
}

export default function TaskList() {
  const { activePlan } = useJarvisStore()

  return (
    <div className="panel panel-accent" style={{ padding: '14px 14px', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        <Zap size={12} color="var(--cyan)" />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--text-secondary)' }}>
          ACTIVE TASKS
        </span>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <AnimatePresence mode="wait">
          {activePlan ? (
            <motion.div key="plan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Goal */}
              <div style={{
                padding: '8px 10px', marginBottom: 10,
                background: 'rgba(0,102,255,0.08)', borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(0,102,255,0.15)',
              }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-dim)', marginBottom: 3, letterSpacing: '0.1em' }}>
                  GOAL
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>
                  {activePlan.goal}
                </div>
              </div>

              {/* Steps */}
              {(activePlan.steps || []).map((step, i) => (
                <StepItem key={step.step_id} step={step} index={i} />
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{
                height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexDirection: 'column', gap: 8, opacity: 0.35,
              }}
            >
              <CheckCircle size={24} color="var(--green)" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-secondary)' }}>
                No active tasks
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
