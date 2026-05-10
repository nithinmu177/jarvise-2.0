import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  CalendarDays,
  CheckCircle2,
  Database,
  Folder,
  Gauge,
  Heart,
  Info,
  LayoutDashboard,
  Lock,
  Mic,
  Monitor,
  Moon,
  Power,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  User,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react'
import toast from 'react-hot-toast'
import useJarvisStore from '../store/jarvisStore'

const navItems = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'AI Assistant', icon: Bot },
  { label: 'System Overview', icon: Gauge },
  { label: 'Projects', icon: Folder },
  { label: 'Files & Data', icon: Database, action: 'open_files', command: 'open file explorer' },
  { label: 'Automations', icon: Monitor, action: 'open_terminal', command: 'open terminal' },
  { label: 'Calendar', icon: CalendarDays, action: 'open_calendar' },
  { label: 'Settings', icon: Settings },
  { label: 'About Jarvis', icon: Info },
]

export default function SettingsView({ now, onNavigate }) {
  const faceFileRef = useRef(null)
  const { accessSettings, setAccessSettings, authStatus, systemInfo, addNotification } = useJarvisStore()
  const [facePassword, setFacePassword] = useState('')
  const [faceBusy, setFaceBusy] = useState(false)
  const [settings, setSettings] = useState({
    theme: 'Dark (Neon Blue)',
    language: 'English (US)',
    personality: 'Friendly & Witty',
    responseLength: 'Balanced',
    autoStart: true,
    tray: true,
    animations: true,
    soundEffects: true,
    wakeWord: 'Wake up Jarvis',
    sensitivity: 89,
    interruptions: true,
    proactive: true,
    emotional: true,
    voice: 'Jarvis (Male)',
    speed: 1,
    volume: 88,
    voiceFeedback: true,
    dataLocation: 'C:\\Jarvis\\Data',
    developerMode: false,
    name: 'Nitin',
  })

  useEffect(() => {
    fetch('/api/settings/access')
      .then((res) => res.json())
      .then(setAccessSettings)
      .catch(() => {})
  }, [setAccessSettings])

  const update = (key, value) => setSettings((s) => ({ ...s, [key]: value }))
  const toggleAccess = (key) => setAccessSettings({ [key]: !accessSettings[key] })

  const save = async () => {
    try {
      const res = await fetch('/api/settings/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accessSettings),
      })
      const data = await res.json()
      setAccessSettings(data)
      addNotification({ type: 'success', text: 'Settings saved' })
      toast.success('Settings saved')
    } catch {
      toast.error('Could not save settings')
    }
  }

  const reset = () => {
    setAccessSettings({
      face_recognition: true,
      voice_recognition: true,
      trusted_user_only: true,
      data_privacy: true,
    })
    toast.success('Access settings reset')
  }

  const uploadFace = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (facePassword !== '26012811') {
      toast.error('Wrong face password')
      event.target.value = ''
      return
    }

    setFaceBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`/api/face/enroll-image?password=${encodeURIComponent(facePassword)}`, {
        method: 'POST',
        body: form,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Face upload failed')
      }
      const data = await res.json().catch(() => ({}))
      addNotification({ type: 'success', text: data.message || 'Trusted face handed over' })
      toast.success(data.message || 'Trusted face handed over')
      setFacePassword('')
    } catch (error) {
      toast.error(error.message || 'Could not add face')
    } finally {
      setFaceBusy(false)
      event.target.value = ''
    }
  }

  return (
    <main className="settings-page">
      <aside className="settings-rail hud-panel">
        <div className="rail-orb" />
        <div className="rail-brand">
          <strong>JARVIS AI</strong>
          <span>v2.1.0</span>
        </div>
        <nav>
          {navItems.map(({ label, icon: Icon, action, command }) => (
            <button key={label} className={label === 'Settings' ? 'active' : ''} onClick={() => onNavigate(label, action, command)}>
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="rail-quote">
          <div className="small-reactor" />
          <p>"I'm not just your assistant, I'm your partner."</p>
          <strong>- Jarvis</strong>
        </div>
      </aside>

      <section className="settings-main">
        <header className="settings-hero hud-panel">
          <div>
            <h1>SETTINGS</h1>
            <p>Customize Jarvis to match your preferences.</p>
          </div>
          <div className="settings-user">
            <span>Hello, <strong>Nitin</strong></span>
            <small>Always at your service.</small>
            <div className="user-ring" />
          </div>
        </header>

        <div className="settings-grid">
          <div className="settings-left">
            <SettingsPanel title="General Settings" icon={<Settings size={16} />}>
              <SelectRow icon={<Moon />} title="Theme" desc="Choose your preferred theme" value={settings.theme} onChange={(v) => update('theme', v)} options={['Dark (Neon Blue)', 'Dark (Arc Blue)', 'High Contrast']} />
              <SelectRow icon={<Sparkles />} title="Language" desc="Set Jarvis response language" value={settings.language} onChange={(v) => update('language', v)} options={['English (US)', 'English (India)', 'Hindi']} />
              <SelectRow icon={<Bot />} title="AI Personality" desc="Set the style of Jarvis" value={settings.personality} onChange={(v) => update('personality', v)} options={['Friendly & Witty', 'Professional', 'Direct']} />
              <SelectRow icon={<SlidersHorizontal />} title="Response Length" desc="Set the length of responses" value={settings.responseLength} onChange={(v) => update('responseLength', v)} options={['Balanced', 'Short', 'Detailed']} />
              <ToggleRow icon={<Power />} title="Auto-start Jarvis" desc="Start Jarvis on system boot" checked={settings.autoStart} onChange={() => update('autoStart', !settings.autoStart)} />
              <ToggleRow icon={<Monitor />} title="Minimize to System Tray" desc="Run in background" checked={settings.tray} onChange={() => update('tray', !settings.tray)} />
              <ToggleRow icon={<Wand2 />} title="Animations & Effects" desc="Enable UI animations" checked={settings.animations} onChange={() => update('animations', !settings.animations)} />
              <ToggleRow icon={<Volume2 />} title="Sound Effects" desc="Enable Jarvis sound feedback" checked={settings.soundEffects} onChange={() => update('soundEffects', !settings.soundEffects)} />
            </SettingsPanel>

            <SettingsPanel title="Jarvis Behavior" icon={<Bot size={16} />}>
              <TextRow icon={<Mic />} title="Wake Word" desc="Activate Jarvis with your voice" value={settings.wakeWord} onChange={(v) => update('wakeWord', v)} />
              <SliderRow icon={<Gauge />} title="Listening Sensitivity" desc="Adjust how sensitive Jarvis listens" value={settings.sensitivity} onChange={(v) => update('sensitivity', v)} suffix="%" />
              <ToggleRow icon={<Zap />} title="Interruptions" desc="Allow Jarvis to respond to interruptions" checked={settings.interruptions} onChange={() => update('interruptions', !settings.interruptions)} />
              <ToggleRow icon={<Sparkles />} title="Proactive Suggestions" desc="Jarvis will suggest based on context" checked={settings.proactive} onChange={() => update('proactive', !settings.proactive)} />
              <ToggleRow icon={<Heart />} title="Emotional Awareness" desc="Enable emotion detection & response" checked={settings.emotional} onChange={() => update('emotional', !settings.emotional)} />
            </SettingsPanel>
          </div>

          <div className="settings-right">
            <SettingsPanel title="Voice Settings" icon={<Mic size={16} />}>
              <SelectRow icon={<Mic />} title="Voice" desc="Select Jarvis voice" value={settings.voice} onChange={(v) => update('voice', v)} options={['Jarvis (Male)', 'Assistant (Female)', 'Neutral']} />
              <SliderRow icon={<Sparkles />} title="Speech Speed" desc="Adjust speech speed" value={settings.speed} min={0.5} max={1.5} step={0.1} onChange={(v) => update('speed', v)} suffix="x" />
              <SliderRow icon={<Volume2 />} title="Voice Volume" desc="Adjust voice volume" value={settings.volume} onChange={(v) => update('volume', v)} suffix="%" />
              <ToggleRow icon={<Wand2 />} title="Voice Feedback" desc="Enable voice responses" checked={settings.voiceFeedback} onChange={() => update('voiceFeedback', !settings.voiceFeedback)} />
            </SettingsPanel>

            <SettingsPanel title="Security & Privacy" icon={<ShieldCheck size={16} />}>
              <AccessRow icon={<ShieldCheck />} title="Face Recognition" desc="Enable face authentication" enabled={accessSettings.face_recognition} onClick={() => toggleAccess('face_recognition')} />
              <PasswordFaceRow
                password={facePassword}
                onPassword={setFacePassword}
                onPick={() => faceFileRef.current?.click()}
                busy={faceBusy}
              />
              <input ref={faceFileRef} type="file" accept="image/*" hidden onChange={uploadFace} />
              <AccessRow icon={<Mic />} title="Voice Recognition" desc="Enable voice authentication" enabled={accessSettings.voice_recognition} onClick={() => toggleAccess('voice_recognition')} />
              <AccessRow icon={<Lock />} title="Data Privacy" desc="Keep all data local & private" enabled={accessSettings.data_privacy} onClick={() => toggleAccess('data_privacy')} />
              <AccessRow icon={<User />} title="Trusted User" desc="Only Nitin can access Jarvis" enabled={accessSettings.trusted_user_only} onClick={() => toggleAccess('trusted_user_only')} />
              <div className={`access-banner ${authStatus === 'verified' || !accessSettings.trusted_user_only ? 'granted' : 'locked'}`}>
                {authStatus === 'verified' || !accessSettings.trusted_user_only ? 'ACCESS GRANTED' : 'ACCESS LOCKED'}
              </div>
            </SettingsPanel>

            <SettingsPanel title="Personalization" icon={<User size={16} />}>
              <TextRow icon={<User />} title="Your Name" desc="Jarvis will address you as" value={settings.name} onChange={(v) => update('name', v)} />
              <ActionRow icon={<Database />} title="Interests" desc="Topics Jarvis should know about" action="Manage" />
              <ActionRow icon={<Power />} title="Daily Goals" desc="Let Jarvis help you achieve" action="Manage" />
              <ActionRow icon={<CalendarDays />} title="Reminders" desc="Manage your reminders" action="Manage" />
            </SettingsPanel>

            <SettingsPanel title="System Settings" icon={<Monitor size={16} />}>
              <TextRow icon={<Database />} title="Data Storage Location" desc="Where Jarvis stores data" value={settings.dataLocation} onChange={(v) => update('dataLocation', v)} />
              <ActionRow icon={<Sparkles />} title="Check for Updates" desc="Keep Jarvis up to date" action="Check Now" />
              <ToggleRow icon={<Settings />} title="Developer Mode" desc="Enable advanced features" checked={settings.developerMode} onChange={() => update('developerMode', !settings.developerMode)} />
            </SettingsPanel>

            <div className="settings-actions">
              <button className="reset-btn" onClick={reset}>RESET ALL SETTINGS</button>
              <button className="save-btn" onClick={save}>SAVE CHANGES <Save size={15} /></button>
            </div>
          </div>
        </div>

        <footer className="settings-status hud-panel">
          <div>
            <strong>{now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</strong>
            <span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <div className="settings-wave">I'm always listening, <strong>Nitin.</strong></div>
          <div className="settings-metrics">
            <span>CPU <strong>{Math.round(systemInfo?.cpu || 0)}%</strong></span>
            <span>RAM <strong>{Math.round(systemInfo?.ram_used || 0)}%</strong></span>
            <span>BATTERY <strong>{Math.round(systemInfo?.battery || 0)}%</strong></span>
          </div>
        </footer>
      </section>
    </main>
  )
}

function SettingsPanel({ title, icon, children }) {
  return (
    <section className="settings-panel hud-panel">
      <div className="settings-panel-title">{icon}<span>{title}</span></div>
      <div>{children}</div>
    </section>
  )
}

function RowShell({ icon, title, desc, children }) {
  return (
    <div className="setting-row">
      <div className="setting-icon">{icon}</div>
      <div className="setting-copy">
        <strong>{title}</strong>
        <span>{desc}</span>
      </div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

function SelectRow({ icon, title, desc, value, onChange, options }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </RowShell>
  )
}

function TextRow({ icon, title, desc, value, onChange }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <input value={value} onChange={(e) => onChange(e.target.value)} />
    </RowShell>
  )
}

function SliderRow({ icon, title, desc, value, onChange, min = 0, max = 100, step = 1, suffix = '' }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <div className="slider-control">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <span>{value}{suffix}</span>
      </div>
    </RowShell>
  )
}

function ToggleRow({ icon, title, desc, checked, onChange }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <button className={`toggle ${checked ? 'on' : ''}`} onClick={onChange}><span /></button>
    </RowShell>
  )
}

function AccessRow({ icon, title, desc, enabled, onClick }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <button className={`access-state ${enabled ? 'enabled' : ''}`} onClick={onClick}>
        {enabled ? 'Enabled' : 'Disabled'}
        {enabled && <CheckCircle2 size={14} />}
      </button>
    </RowShell>
  )
}

function PasswordFaceRow({ password, onPassword, onPick, busy }) {
  return (
    <RowShell icon={<Upload />} title="Handover Face" desc="Password required to replace trusted face">
      <div className="face-password-control">
        <input
          type="password"
          inputMode="numeric"
          placeholder="Password"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
        />
        <button onClick={onPick} disabled={busy || password.length === 0}>
          {busy ? 'Saving...' : 'Handover'}
        </button>
      </div>
    </RowShell>
  )
}

function ActionRow({ icon, title, desc, action }) {
  return (
    <RowShell icon={icon} title={title} desc={desc}>
      <button className="manage-btn">{action}</button>
    </RowShell>
  )
}
