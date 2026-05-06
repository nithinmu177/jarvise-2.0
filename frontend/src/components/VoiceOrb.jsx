/**
 * VoiceOrb.jsx — Central animated voice orb (Jarvis-style)
 */
import { motion, useAnimation } from 'framer-motion'
import { useEffect } from 'react'
import useJarvisStore from '../store/jarvisStore'

const NUM_RINGS = 4

export default function VoiceOrb({ onActivate }) {
  const { isListening, isSpeaking, isProcessing, connected } = useJarvisStore()
  const controls = useAnimation()

  const state = !connected ? 'offline'
    : isListening ? 'listening'
    : isSpeaking   ? 'speaking'
    : isProcessing ? 'processing'
    : 'idle'

  const colors = {
    idle:       ['#00d4ff', '#0066ff'],
    listening:  ['#00ff88', '#00d4ff'],
    speaking:   ['#7b2fff', '#00d4ff'],
    processing: ['#ff6b35', '#ffcc00'],
    offline:    ['#ff3366', '#660022'],
  }

  const [c1, c2] = colors[state]

  useEffect(() => {
    if (state === 'listening' || state === 'speaking') {
      controls.start({ scale: [1, 1.15, 1], transition: { repeat: Infinity, duration: 0.8 } })
    } else if (state === 'processing') {
      controls.start({ rotate: 360, transition: { repeat: Infinity, duration: 2, ease: 'linear' } })
    } else {
      controls.start({ scale: 1, rotate: 0 })
    }
  }, [state, controls])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      {/* State label */}
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: 10,
        letterSpacing: '0.2em', color: c1,
        textShadow: `0 0 10px ${c1}`, textTransform: 'uppercase',
        transition: 'color 0.3s',
      }}>
        {state === 'idle' ? 'STANDBY' : state.toUpperCase()}
      </div>

      {/* Orb container */}
      <div style={{ position: 'relative', width: 180, height: 180, cursor: 'pointer' }}
           onClick={onActivate}>

        {/* Outer pulsing rings */}
        {NUM_RINGS > 0 && Array.from({ length: NUM_RINGS }).map((_, i) => (
          <motion.div key={i}
            style={{
              position: 'absolute',
              inset: -(i + 1) * 16,
              borderRadius: '50%',
              border: `1px solid ${c1}`,
              opacity: 0,
            }}
            animate={state !== 'offline' ? {
              opacity: [0, 0.25 - i * 0.05, 0],
              scale:   [0.85, 1.1, 1.25],
            } : { opacity: 0 }}
            transition={{
              repeat: Infinity,
              duration: 2.5 + i * 0.4,
              delay: i * 0.5,
              ease: 'easeOut',
            }}
          />
        ))}

        {/* Main orb */}
        <motion.div animate={controls}
          style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            background: `radial-gradient(circle at 35% 35%, ${c1}40, ${c2}20 50%, #000 100%)`,
            border: `2px solid ${c1}`,
            boxShadow: `0 0 30px ${c1}60, 0 0 60px ${c2}30, inset 0 0 30px ${c1}10`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'border-color 0.3s, box-shadow 0.3s',
          }}>

          {/* Inner core */}
          <motion.div
            animate={{ scale: state !== 'idle' && state !== 'offline' ? [1, 1.2, 1] : 1 }}
            transition={{ repeat: Infinity, duration: 1.2 }}
            style={{
              width: 60, height: 60, borderRadius: '50%',
              background: `radial-gradient(circle, ${c1}, ${c2})`,
              boxShadow: `0 0 20px ${c1}`,
            }}
          />

          {/* Audio waveform bars (visible when listening/speaking) */}
          {(isListening || isSpeaking) && (
            <div style={{
              position: 'absolute', display: 'flex', gap: 4,
              alignItems: 'center', bottom: 35,
            }}>
              {[1, 2, 3, 2, 1].map((h, i) => (
                <motion.div key={i}
                  animate={{ height: [`${h * 6}px`, `${h * 18}px`, `${h * 6}px`] }}
                  transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }}
                  style={{
                    width: 3, background: c1,
                    borderRadius: 2, boxShadow: `0 0 4px ${c1}`,
                  }}
                />
              ))}
            </div>
          )}
        </motion.div>

        {/* Corner brackets */}
        <div className="bracket-tl" /><div className="bracket-tr" />
        <div className="bracket-bl" /><div className="bracket-br" />
      </div>

      {/* Instruction */}
      <div style={{
        fontFamily: 'var(--font-mono)', fontSize: 10,
        color: 'var(--text-dim)', letterSpacing: '0.1em',
      }}>
        {isListening ? '● RECORDING' : 'CLICK TO SPEAK'}
      </div>
    </div>
  )
}
