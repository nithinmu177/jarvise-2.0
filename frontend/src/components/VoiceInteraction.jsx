/**
 * VoiceInteraction.jsx — Left HUD Panel
 * Waveform and voice status
 */
import { motion } from 'framer-motion'
import { Mic, MicOff } from 'lucide-react'
import useJarvisStore from '../store/jarvisStore'

export default function VoiceInteraction({ onToggle }) {
  const { isListening, micStatus, micError, interimTranscript } = useJarvisStore()
  const blocked = micStatus === 'blocked' || micStatus === 'unsupported' || micStatus === 'error'

  return (
    <div className="hud-panel" style={{ padding: 16 }}>
      <div className="hud-header">
        <span>Voice Interaction</span>
        {blocked ? <MicOff size={12} /> : <Mic size={12} />}
      </div>

      <div style={{ marginTop: 16, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        {[...Array(30)].map((_, i) => (
          <motion.div
            key={i}
            animate={isListening ? {
              height: [10, Math.random() * 60 + 10, 10]
            } : {
              height: [10, Math.random() * 5 + 5, 10]
            }}
            transition={{
              repeat: Infinity,
              duration: 0.5 + Math.random() * 0.5,
              delay: i * 0.05
            }}
            style={{
              width: 3,
              background: 'linear-gradient(to top, var(--cyan), var(--blue))',
              borderRadius: 2,
              boxShadow: '0 0 5px var(--cyan-dim)'
            }}
          />
        ))}
      </div>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.05em' }}>
          Click the core, allow mic, then say: "Wake up Jarvis"
        </span>
        {interimTranscript && (
          <span style={{ fontSize: 10, color: 'var(--cyan)', lineHeight: 1.35 }}>
            Hearing: {interimTranscript}
          </span>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="status-dot" style={{ background: isListening ? 'var(--green)' : blocked ? 'var(--red)' : 'var(--text-dim)', boxShadow: isListening ? '0 0 8px var(--green)' : blocked ? '0 0 8px var(--red)' : 'none' }} />
          <span style={{ fontSize: 9, color: isListening ? 'var(--green)' : blocked ? 'var(--red)' : 'var(--text-dim)', fontWeight: 700 }}>
            {isListening ? 'MICROPHONE ACTIVE' : blocked ? 'MICROPHONE BLOCKED' : `MICROPHONE ${micStatus.toUpperCase()}`}
          </span>
        </div>
        {micError && (
          <span style={{ fontSize: 9, color: 'var(--red)', lineHeight: 1.35 }}>
            {micError}
          </span>
        )}
        <button className="btn" onClick={onToggle} style={{ height: 30, alignSelf: 'flex-start', marginTop: 4, fontSize: 10 }}>
          {isListening ? 'Stop Mic' : 'Enable Mic'}
        </button>
      </div>
    </div>
  )
}
