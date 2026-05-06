/**
 * ConversationLog.jsx — Chat history display with role-based styling
 */
import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, User, Terminal } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

function Message({ msg }) {
  const isUser = msg.role === 'user'
  const isSystem = msg.role === 'system'

  const bg = isUser ? 'rgba(0, 102, 255, 0.08)'
    : isSystem ? 'rgba(255, 107, 53, 0.06)'
    : 'rgba(0, 212, 255, 0.05)'

  const border = isUser ? 'rgba(0, 102, 255, 0.2)'
    : isSystem ? 'rgba(255, 107, 53, 0.15)'
    : 'rgba(0, 212, 255, 0.12)'

  const color = isUser ? 'var(--blue)' : isSystem ? 'var(--orange)' : 'var(--cyan)'
  const Icon = isUser ? User : isSystem ? Terminal : Bot

  return (
    <motion.div
      initial={{ opacity: 0, x: isUser ? 20 : -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{
        display: 'flex', gap: 10, padding: '10px 12px',
        background: bg, border: `1px solid ${border}`,
        borderRadius: 'var(--radius)', marginBottom: 8,
        alignItems: 'flex-start',
      }}
    >
      {/* Avatar */}
      <div style={{
        width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
        background: `${color}18`, border: `1px solid ${color}40`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={12} color={color} />
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: 8, letterSpacing: '0.15em',
          color, marginBottom: 5, textTransform: 'uppercase',
        }}>
          {isUser ? 'YOU' : isSystem ? 'SYSTEM' : 'JARVIES'}
        </div>
        <div style={{
          fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.6,
          color: 'var(--text-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        }}>
          {msg.content}
        </div>
      </div>

      {/* Timestamp */}
      <div style={{
        fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-dim)',
        flexShrink: 0, marginTop: 2,
      }}>
        {new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })}
      </div>
    </motion.div>
  )
}

export default function ConversationLog() {
  const { messages } = useJarvisStore()
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div className="panel panel-accent" style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{
        padding: '14px 16px 10px', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', borderBottom: '1px solid var(--border)',
      }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.15em', color: 'var(--text-secondary)' }}>
          CONVERSATION LOG
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--text-dim)' }}>
          {messages.length} messages
        </span>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
        {messages.length === 0 ? (
          <div style={{
            height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexDirection: 'column', gap: 10, opacity: 0.4,
          }}>
            <Bot size={32} color="var(--cyan)" />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)' }}>
              Awaiting your command...
            </span>
          </div>
        ) : (
          <AnimatePresence>
            {messages.map((msg) => <Message key={msg.id} msg={msg} />)}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
