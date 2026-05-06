/**
 * App.jsx — Jarvies 2.0 Main Application
 * Full futuristic HUD layout with all panels
 */
import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Mic, MicOff, Settings, Volume2, Power } from 'lucide-react'
import toast, { Toaster } from 'react-hot-toast'

import { useWebSocket } from './hooks/useWebSocket'
import { useVoice, speakText } from './hooks/useVoice'
import useJarvisStore from './store/jarvisStore'

import VoiceOrb from './components/VoiceOrb'
import SystemStatus from './components/SystemStatus'
import ConversationLog from './components/ConversationLog'
import TaskList from './components/TaskList'
import Notifications from './components/Notifications'

// ── Boot Screen ────────────────────────────────────────────────────────────────
function BootScreen({ onComplete }) {
  const [progress, setProgress] = useState(0)
  const lines = [
    'INITIALIZING JARVIES 2.0...',
    'LOADING NEURAL MODULES...',
    'CONNECTING AI BRAIN...',
    'VOICE ENGINE READY...',
    'SYSTEMS NOMINAL...',
  ]
  const [lineIdx, setLineIdx] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => {
        const next = p + 2
        if (next >= 100) { clearInterval(interval); }
        return Math.min(next, 100)
      })
    }, 40)
    const lineTimer = setInterval(() => setLineIdx((i) => Math.min(i + 1, lines.length - 1)), 400)
    return () => { clearInterval(interval); clearInterval(lineTimer) }
  }, [])

  return (
    <motion.div
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.5 }}
      style={{
        position: 'fixed', inset: 0, background: 'var(--bg-primary)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        zIndex: 100,
      }}
    >
      <div className="grid-bg" /><div className="vignette" />

      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
        style={{ textAlign: 'center', zIndex: 1 }}
      >
        {/* Logo */}
        <motion.div
          animate={{ textShadow: ['0 0 20px #00d4ff', '0 0 40px #00d4ff', '0 0 20px #00d4ff'] }}
          transition={{ repeat: Infinity, duration: 2 }}
          style={{
            fontFamily: 'var(--font-display)', fontSize: 64, fontWeight: 900,
            color: 'var(--cyan)', letterSpacing: '0.1em', lineHeight: 1,
          }}
        >
          JARVIES
        </motion.div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--text-secondary)', letterSpacing: '0.4em', marginTop: 8 }}>
          ADVANCED AI ASSISTANT · V2.0
        </div>

        {/* Progress bar or Start Button */}
        <div style={{ marginTop: 48, width: 360, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {progress < 100 ? (
            <>
              <div style={{ height: 2, width: '100%', background: 'var(--border)', borderRadius: 1, overflow: 'hidden' }}>
                <motion.div
                  animate={{ width: `${progress}%` }}
                  style={{ height: '100%', background: 'var(--cyan)', boxShadow: '0 0 12px var(--cyan)' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginTop: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)' }}>
                  {lines[lineIdx]}
                </span>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, color: 'var(--cyan)' }}>
                  {progress}%
                </span>
              </div>
            </>
          ) : (
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ scale: 1.05, boxShadow: '0 0 20px rgba(0,212,255,0.4)' }}
              whileTap={{ scale: 0.95 }}
              onClick={onComplete}
              style={{
                background: 'transparent', border: '1px solid var(--cyan)',
                color: 'var(--cyan)', padding: '12px 40px', borderRadius: 4,
                fontFamily: 'var(--font-display)', fontSize: 14, letterSpacing: '0.2em',
                cursor: 'pointer', textTransform: 'uppercase',
                boxShadow: '0 0 10px rgba(0,212,255,0.2)',
                transition: 'all 0.3s',
              }}
            >
              Initialize System
            </motion.button>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Command Input ──────────────────────────────────────────────────────────────
function CommandInput({ onSend, voice }) {
  const [value, setValue] = useState('')
  const { isListening, startListening, stopListening, isSupported } = voice
  const { interimTranscript } = useJarvisStore()

  const handleSend = () => {
    if (!value.trim()) return
    onSend(value.trim())
    setValue('')
  }

  return (
    <div style={{
      display: 'flex', gap: 10, padding: '14px 16px',
      borderTop: '1px solid var(--border)',
      background: 'rgba(0,5,15,0.6)', backdropFilter: 'blur(10px)',
    }}>
      {/* Voice button */}
      {isSupported && (
        <motion.button
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={isListening ? stopListening : startListening}
          style={{
            width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
            background: isListening ? 'rgba(0,255,136,0.15)' : 'transparent',
            border: `1px solid ${isListening ? 'var(--green)' : 'var(--border-bright)'}`,
            color: isListening ? 'var(--green)' : 'var(--cyan)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: isListening ? '0 0 12px var(--green)' : 'none',
            transition: 'all 0.2s',
          }}
        >
          {isListening ? <MicOff size={16} /> : <Mic size={16} />}
        </motion.button>
      )}

      {/* Text input */}
      <input
        className="input"
        value={isListening ? (interimTranscript || value) : value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
        placeholder={isListening ? 'Listening...' : 'Type a command or speak...'}
        style={{ flex: 1, color: isListening ? 'var(--green)' : 'inherit' }}
        id="command-input"
      />

      {/* Send button */}
      <motion.button
        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
        onClick={handleSend}
        className="btn btn-primary"
        style={{ flexShrink: 0, padding: '0 18px', height: 44 }}
        id="send-btn"
      >
        <Send size={14} />
        SEND
      </motion.button>
    </div>
  )
}

// ── Main App ───────────────────────────────────────────────────────────────────
export default function App() {
  const [booted, setBooted] = useState(false)
  const { addMessage, setProcessing, connected, isListening: storeListening } = useJarvisStore()

  const { sendCommand } = useWebSocket()

  const handleCommand = useCallback(async (text) => {
    if (!text.trim()) return
    addMessage({ role: 'user', content: text })
    setProcessing(true)

    if (!sendCommand(text)) {
      try {
        const res = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, source: 'text' }),
        })
        const data = await res.json()
        const reply = data.response || 'Done.'
        addMessage({ role: 'assistant', content: reply })
        speakText(reply) // Use direct export to break circular dependency
      } catch (e) {
        addMessage({ role: 'system', content: 'Backend offline.' })
      } finally {
        setProcessing(false)
      }
    }
  }, [addMessage, setProcessing, sendCommand])

  const { isListening, startListening, stopListening, isSupported, speak: originalSpeak, stopSpeaking } = useVoice(handleCommand)

  // Custom speak that ensures microphone is off before starting
  const speak = useCallback((text) => {
    stopListening()
    originalSpeak(text)
  }, [stopListening, originalSpeak])

  // Speak incoming assistant messages from WebSocket
  const lastMsgRef = useRef(null)
  const messages = useJarvisStore(s => s.messages)
  useEffect(() => {
    const last = messages[messages.length - 1]
    if (last?.role === 'assistant' && last !== lastMsgRef.current) {
      lastMsgRef.current = last
      speak(last.content)
    }
  }, [messages, speak])

  // Auto-activate voice on boot & after speaking
  const { isSpeaking } = useJarvisStore()
  useEffect(() => {
    // ONLY stop speaking if the user MANUALLY clicks the mic (isListening changes to true while isSpeaking)
    // We don't want the auto-listen logic to accidentally stop speaking.
    
    if (booted && isSupported && !isListening && !isSpeaking) {
      const timer = setTimeout(() => {
        // Double check state inside timeout
        if (!useJarvisStore.getState().isSpeaking) {
          startListening()
        }
      }, 1500) // Increased delay to ensure speech is fully done
      return () => clearTimeout(timer)
    }
  }, [booted, isSupported, isListening, isSpeaking, startListening])

  return (
    <>
      {/* Boot screen */}
      <AnimatePresence>
        {!booted && <BootScreen onComplete={() => setBooted(true)} />}
      </AnimatePresence>

      {/* Toast notifications */}
      <Toaster position="top-right" toastOptions={{
        style: {
          background: 'var(--bg-panel)', color: 'var(--text-primary)',
          border: '1px solid var(--border)', fontFamily: 'var(--font-mono)', fontSize: 12,
        }
      }} />

      {/* Main HUD */}
      <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
        <div className="grid-bg" />
        <div className="vignette" />
        <div className="scan-line" />

        {/* Header bar */}
        <div style={{
          position: 'relative', zIndex: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 20px', borderBottom: '1px solid var(--border)',
          background: 'rgba(2,4,8,0.7)', backdropFilter: 'blur(12px)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <motion.div
              animate={{ textShadow: ['0 0 8px #00d4ff', '0 0 20px #00d4ff', '0 0 8px #00d4ff'] }}
              transition={{ repeat: Infinity, duration: 3 }}
              style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--cyan)', letterSpacing: '0.12em' }}
            >
              JARVIES 2.0
            </motion.div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.1em' }}>
              ADVANCED AI ASSISTANT
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={`status-dot ${connected ? '' : 'offline'}`} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: connected ? 'var(--green)' : 'var(--red)', letterSpacing: '0.1em' }}>
                {connected ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            <Volume2 size={14} color="var(--text-dim)" style={{ cursor: 'pointer' }} />
            <Settings size={14} color="var(--text-dim)" style={{ cursor: 'pointer' }} />
            <Power size={14} color="var(--red)" style={{ cursor: 'pointer', opacity: 0.5 }} />
          </div>
        </div>

        {/* ── Main Grid Layout ── */}
        <div style={{
          position: 'relative', zIndex: 5,
          display: 'grid',
          gridTemplateColumns: '240px 1fr 220px',
          gridTemplateRows: '1fr auto',
          gap: 10, padding: 10,
          height: 'calc(100vh - 52px)',
        }}>
          {/* LEFT: System Status + Notifications */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflow: 'hidden' }}>
            <SystemStatus />
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <Notifications />
            </div>
          </div>

          {/* CENTER: Conversation + Input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0, overflow: 'hidden', borderRadius: 'var(--radius-lg)' }}>
            {/* Voice orb + conversation */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Orb */}
              <div style={{
                display: 'flex', justifyContent: 'center', alignItems: 'center',
                padding: '16px 0 10px', flexShrink: 0,
              }}>
                <VoiceOrb onActivate={() => {
                  if (isSpeaking) {
                    stopSpeaking()
                    stopListening()
                  } else if (isListening) {
                    stopListening()
                  } else {
                    startListening()
                  }
                }} />
              </div>
              {/* Chat log */}
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <ConversationLog />
              </div>
            </div>

            {/* Input bar */}
            <div style={{
              background: 'var(--bg-panel)', borderTop: '1px solid var(--border)',
              borderRadius: '0 0 var(--radius-lg) var(--radius-lg)',
            }}>
              <CommandInput 
                onSend={handleCommand} 
                voice={{ isListening, startListening, stopListening, isSupported }}
              />
            </div>
          </div>

          {/* RIGHT: Task List */}
          <div style={{ overflow: 'hidden' }}>
            <TaskList />
          </div>
        </div>
      </div>
    </>
  )
}
