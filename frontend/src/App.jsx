import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Activity,
  Bell,
  Bot,
  CalendarDays,
  Database,
  FileText,
  Folder,
  Gauge,
  Globe,
  Grid2X2,
  Heart,
  Info,
  Monitor,
  Play,
  Send,
  Settings,
  Sparkles,
  Terminal,
} from 'lucide-react'
import toast, { Toaster } from 'react-hot-toast'

import { useWebSocket } from './hooks/useWebSocket'
import { useVoice } from './hooks/useVoice'
import useJarvisStore from './store/jarvisStore'

import SystemOverview from './components/SystemOverview'
import VoiceInteraction from './components/VoiceInteraction'
import CodingAssistant from './components/CodingAssistant'
import CenterCore from './components/CenterCore'
import FaceRecognition from './components/FaceRecognition'
import ProjectTracking from './components/ProjectTracking'
import Notifications from './components/Notifications'
import SettingsView from './components/SettingsView'

function BootScreen({ onComplete }) {
  const [progress, setProgress] = useState(0)
  const lines = [
    'INITIALIZING JARVIS PROTOCOL...',
    'NEURAL LINK STABILIZED.',
    'NITIN IDENTITY DETECTED.',
    'HUD DEPLOYED.',
    'WELCOME BACK, NITIN.',
  ]
  const [lineIdx, setLineIdx] = useState(0)

  useEffect(() => {
    const progressTimer = setInterval(() => {
      setProgress((p) => {
        const next = p + 4
        if (next >= 100) clearInterval(progressTimer)
        return Math.min(next, 100)
      })
    }, 45)
    const lineTimer = setInterval(() => setLineIdx((i) => Math.min(i + 1, lines.length - 1)), 520)
    return () => {
      clearInterval(progressTimer)
      clearInterval(lineTimer)
    }
  }, [])

  useEffect(() => {
    if (progress !== 100) return undefined
    const enterTimer = setTimeout(onComplete, 450)
    return () => clearTimeout(enterTimer)
  }, [onComplete, progress])

  return (
    <motion.div className="boot-screen" exit={{ opacity: 0 }}>
      <div className="grid-bg" />
      <div className="scan-line" />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="boot-card">
        <h1>JARVIS</h1>
        <div className="boot-progress">
          <motion.div animate={{ width: `${progress}%` }} />
        </div>
        <span>{lines[lineIdx]}</span>
        {progress === 100 && <span>ENTERING SYSTEM...</span>}
      </motion.div>
    </motion.div>
  )
}

export default function App() {
  const [booted, setBooted] = useState(false)
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [now, setNow] = useState(new Date())
  const speakRef = useRef(null)

  const {
    addMessage,
    addNotification,
    setProcessing,
    setUserEmotion,
    isAwake,
    setAwake,
    authStatus,
    accessSettings,
    inputText,
    setInputText,
  } = useJarvisStore()

  const onVoiceResponse = useCallback(() => {}, [])
  const { sendCommand, sendAction } = useWebSocket(onVoiceResponse)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const handleCommand = useCallback(async (text) => {
    const clean = text.trim()
    if (!clean) return
    const lower = clean.toLowerCase()

    if (accessSettings.trusted_user_only && accessSettings.face_recognition && authStatus !== 'verified') {
      addMessage({ role: 'system', content: 'Face verification required. Jarvis is locked to Nitin.' })
      addNotification({ type: 'warning', text: 'Verify your face first' })
      setProcessing(false)
      return
    }

    if (!isAwake && (lower.includes('wake up') || lower.includes('jarvis'))) {
      setAwake(true)
      const reply = "Yes Nitin, I'm here. All systems are active."
      addMessage({ role: 'assistant', content: reply })
      addNotification({ type: 'success', text: 'Voice activation accepted' })
      return
    }

    addMessage({ role: 'user', content: clean })
    setProcessing(true)

    if (!sendCommand(clean)) {
      try {
        const res = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, source: 'text' }),
        })
        const data = await res.json()
        if (data.emotion) setUserEmotion(data.emotion)
        const reply = data.response || 'Done.'
        addMessage({ role: 'assistant', content: reply })
      } catch {
        const offlineReply = 'Backend connection is offline, but the HUD is active.'
        addMessage({ role: 'system', content: offlineReply })
        addNotification({ type: 'warning', text: 'Backend connection offline' })
      } finally {
        setProcessing(false)
      }
    }
  }, [addMessage, addNotification, setProcessing, setUserEmotion, sendCommand, isAwake, setAwake, authStatus, accessSettings])

  const { isListening, startListening, stopListening, speak: originalSpeak } = useVoice(handleCommand)
  const toggleListening = useCallback(() => {
    if (!accessSettings.voice_recognition) {
      addMessage({ role: 'system', content: 'Voice recognition is disabled in Settings.' })
      addNotification({ type: 'warning', text: 'Voice recognition disabled' })
      return
    }
    if (isListening) stopListening()
    else startListening()
  }, [isListening, startListening, stopListening, accessSettings.voice_recognition, addMessage, addNotification])

  useEffect(() => {
    speakRef.current = (text) => {
      originalSpeak(text)
    }
  }, [originalSpeak])

  const runActionFallback = useCallback(async (action, label) => {
    try {
      const res = await fetch('/api/system/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Action failed')
      addMessage({ role: 'assistant', content: data.response })
      addNotification({ type: 'success', text: `${label} opened` })
      return true
    } catch {
      addNotification({ type: 'warning', text: `${label} needs backend connection` })
      return false
    }
  }, [addMessage, addNotification])

  const activateNav = useCallback((label, action, fallbackCommand) => {
    setActiveNav(label)
    addNotification({ type: 'info', text: `${label} module activated` })

    if (action) {
      if (sendAction(action)) return
      runActionFallback(action, label)
      return
    }
    if (fallbackCommand) {
      handleCommand(fallbackCommand)
      return
    }

    const reply = `${label} module is ready.`
    addMessage({ role: 'assistant', content: reply })
  }, [addMessage, addNotification, handleCommand, sendAction, runActionFallback])

  const submitInput = () => {
    const value = inputText
    setInputText('')
    handleCommand(value)
  }

  const isSettings = activeNav === 'Settings'

  return (
    <>
      <AnimatePresence>{!booted && <BootScreen onComplete={() => setBooted(true)} />}</AnimatePresence>
      <Toaster position="top-center" toastOptions={{ style: { background: '#00111f', color: '#dff7ff', border: '1px solid rgba(0, 212, 255, 0.35)' } }} />

      <div className={`jarvis-shell ${isSettings ? 'settings-mode' : ''}`}>
        <div className="grid-bg" />
        <div className="scan-line" />
        <div className="vignette" />
        <div className="corner-frame" />

        {!isSettings && <header className="topbar">
          <div className="brand-lockup">
            <strong>JARVIS AI</strong>
            <span>v2.1.0</span>
          </div>

          <div className="greeting">
            <h1>Good Evening, <span>Nitin</span></h1>
            <p>I'm here. How can I help you today?</p>
          </div>

          <div className="top-icons">
            {[Sparkles, Bell, Activity, Settings].map((Icon, i) => (
              <button key={i} className="icon-chip" onClick={() => activateNav(i === 3 ? 'Settings' : 'Dashboard')}>
                <Icon size={10} />
              </button>
            ))}
          </div>
        </header>}

        {isSettings ? (
          <SettingsView now={now} onNavigate={activateNav} />
        ) : (
        <>
          {activeNav === 'Dashboard' ? (
          <main className="hud-grid">
          <section className="left-stack">
            <SystemOverview />
            <VoiceInteraction onToggle={toggleListening} />
            <CodingAssistant />
          </section>

          <section className="center-stage">
            <CenterCore onActivate={toggleListening} />

            <div className="jarvis-message hud-panel">
              <div className="mini-orb" />
              <JarvisConversationPanel />
              <div className="mini-wave" />
              <div className="command-row">
                <input
                  className="input"
                  placeholder="Type a command..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitInput()}
                />
                <button className="send-btn" onClick={submitInput} title="Send command">
                  <Send size={19} />
                </button>
              </div>
            </div>
          </section>

          <section className="right-stack">
            <FaceRecognition />
            <Notifications />
            <ProjectTracking />
          </section>
          </main>
          ) : (
            <ModuleView activeNav={activeNav} activateNav={activateNav} toggleListening={toggleListening} />
          )}

        <footer className="dock">
          <div className="time-cluster">
            <button className="reactor-button" onClick={() => activateNav('Dashboard')}>
              <Grid2X2 size={20} />
            </button>
            <div>
              <span>{now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              <strong>{now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</strong>
            </div>
          </div>

          <nav className="nav-dock">
            <Nav icon={<Grid2X2 size={18} />} label="Dashboard" active={activeNav === 'Dashboard'} onClick={() => activateNav('Dashboard')} />
            <Nav icon={<Folder size={18} />} label="Files" active={activeNav === 'Files'} onClick={() => activateNav('Files', 'open_files', 'open file explorer')} />
            <Nav icon={<Terminal size={18} />} label="Terminal" active={activeNav === 'Terminal'} onClick={() => activateNav('Terminal', 'open_terminal', 'open terminal')} />
            <Nav icon={<Globe size={18} />} label="Browser" active={activeNav === 'Browser'} onClick={() => activateNav('Browser', 'open_browser', 'open browser')} />
            <Nav icon={<FileText size={18} />} label="Notes" active={activeNav === 'Notes'} onClick={() => activateNav('Notes', 'open_notes', 'open notepad')} />
            <Nav icon={<Play size={18} />} label="Media" active={activeNav === 'Media'} onClick={() => activateNav('Media', 'open_media', 'open spotify')} />
            <Nav icon={<Settings size={18} />} label="Settings" active={activeNav === 'Settings'} onClick={() => activateNav('Settings')} />
          </nav>

          <div className="service-tag">
            <Sparkles size={18} />
            <span>Always at your service,<strong>Nitin.</strong></span>
            <Heart size={34} fill="currentColor" />
          </div>
        </footer>
        </>
        )}
      </div>
    </>
  )
}

function ModuleView({ activeNav, activateNav, toggleListening }) {
  const { messages } = useJarvisStore()
  const latest = messages[messages.length - 1]?.content || 'Ready for your command.'

  const moduleMeta = {
    'AI Assistant': { icon: Bot, title: 'AI Assistant', text: latest },
    'System Overview': { icon: Gauge, title: 'System Overview', text: 'Live CPU, memory, storage, and battery status.' },
    Projects: { icon: Folder, title: 'Projects', text: 'Track active Jarvis work and project progress.' },
    'Files & Data': { icon: Database, title: 'Files & Data', text: 'Open and manage local files through Jarvis.' },
    Automations: { icon: Monitor, title: 'Automations', text: 'Run system automation and terminal workflows.' },
    Calendar: { icon: CalendarDays, title: 'Calendar', text: 'Open calendar and reminders.' },
    'About Jarvis': { icon: Info, title: 'About Jarvis', text: 'Jarvis 2.1.0, local AI powered by Ollama.' },
  }
  const meta = moduleMeta[activeNav] || moduleMeta['AI Assistant']
  const Icon = meta.icon

  return (
    <main className="module-grid">
      <section className="module-hero hud-panel">
        <div className="module-title">
          <Icon size={26} />
          <div>
            <h2>{meta.title}</h2>
            <p>{meta.text}</p>
          </div>
        </div>
        <div className="module-actions">
          {activeNav === 'AI Assistant' && <button onClick={toggleListening}>Start Voice</button>}
          {activeNav === 'Files & Data' && <button onClick={() => activateNav('Files & Data', 'open_files', 'open file explorer')}>Open Files</button>}
          {activeNav === 'Automations' && <button onClick={() => activateNav('Automations', 'open_terminal', 'open terminal')}>Open Terminal</button>}
          {activeNav === 'Calendar' && <button onClick={() => activateNav('Calendar', 'open_calendar')}>Open Calendar</button>}
          <button onClick={() => activateNav('Dashboard')}>Dashboard</button>
        </div>
      </section>

      <section className="module-content">
        {activeNav === 'AI Assistant' && (
          <>
            <CenterCore onActivate={toggleListening} />
            <VoiceInteraction onToggle={toggleListening} />
          </>
        )}
        {activeNav === 'System Overview' && <SystemOverview />}
        {activeNav === 'Projects' && <ProjectTracking />}
        {['Files & Data', 'Automations', 'Calendar', 'About Jarvis'].includes(activeNav) && (
          <div className="hud-panel module-note">
            <p>{meta.text}</p>
            <p>Use voice or the action button above for this module.</p>
          </div>
        )}
      </section>
    </main>
  )
}

function Nav({ icon, label, active, onClick }) {
  return (
    <button className={`dock-item ${active ? 'active' : ''}`} onClick={onClick} title={label}>
      {icon}
      <span>{label}</span>
    </button>
  )
}

function JarvisConversationPanel() {
  const { messages, interimTranscript, isProcessing } = useJarvisStore()
  const listRef = useRef(null)
  const visibleMessages = messages.length > 0
    ? messages.slice(-12)
    : [{ id: 'welcome', role: 'assistant', content: "I'm listening, Nitin. Everything we talk about will appear here." }]

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, interimTranscript])

  return (
    <div className="jarvis-copy conversation-panel">
      <div className="hud-header inline">JARVIS</div>
      <div className="conversation-log" ref={listRef}>
        {visibleMessages.map((message) => (
          <div className={`conversation-line ${message.role}`} key={message.id}>
            <span>{message.role === 'user' ? 'YOU' : message.role === 'system' ? 'SYS' : 'JARVIS'}</span>
            <p>{message.content || (message.role === 'assistant' && isProcessing ? 'Thinking...' : '')}</p>
          </div>
        ))}
        {interimTranscript && (
          <div className="conversation-line user live">
            <span>YOU</span>
            <p>{interimTranscript}</p>
          </div>
        )}
      </div>
    </div>
  )
}
