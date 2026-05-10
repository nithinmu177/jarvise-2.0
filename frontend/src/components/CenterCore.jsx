import { motion } from 'framer-motion'
import useJarvisStore from '../store/jarvisStore'

export default function CenterCore({ onActivate }) {
  const { isListening, isSpeaking, isProcessing } = useJarvisStore()

  const state = isListening ? 'listening' : isSpeaking ? 'speaking' : isProcessing ? 'processing' : 'idle'
  const color = state === 'listening' ? '#00ff8b' : state === 'processing' ? '#ffcc33' : '#18c8ff'

  return (
    <div className="core-wrap">
      <div className="listener-badge">
        <motion.span animate={{ opacity: [0.25, 1, 0.25] }} transition={{ repeat: Infinity, duration: 1.3 }} />
        {state === 'idle' ? 'Listening...' : state}
        <i />
      </div>

      <button className="core-button" onClick={onActivate} aria-label="Activate Jarvis voice listening">
        <div className="core-dotted" />
        <motion.div className="core-ring ring-a" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 18, ease: 'linear' }} />
        <motion.div className="core-ring ring-b" animate={{ rotate: -360 }} transition={{ repeat: Infinity, duration: 11, ease: 'linear' }} />
        <motion.div className="core-ring ring-c" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 7, ease: 'linear' }} />

        {[...Array(36)].map((_, index) => (
          <span
            className="core-tick"
            key={index}
            style={{
              transform: `rotate(${index * 10}deg) translateY(-150px)`,
              opacity: index % 3 === 0 ? 1 : 0.42,
              background: index % 4 === 0 ? color : '#126fb5',
            }}
          />
        ))}

        {[...Array(18)].map((_, index) => (
          <motion.span
            className="core-spark"
            key={`spark-${index}`}
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.7, 1.5, 0.7] }}
            transition={{ repeat: Infinity, duration: 1.7 + (index % 4) * 0.24, delay: index * 0.08 }}
            style={{ transform: `rotate(${index * 20}deg) translateX(188px)` }}
          />
        ))}

        <motion.div
          className="core-inner"
          animate={{ scale: isListening || isSpeaking ? [1, 1.04, 1] : [1, 1.015, 1] }}
          transition={{ repeat: Infinity, duration: 1.8 }}
          style={{ '--core-color': color }}
        >
          <div className="core-nucleus" />
        </motion.div>
      </button>
    </div>
  )
}
