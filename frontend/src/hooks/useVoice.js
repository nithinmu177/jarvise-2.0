/**
 * useVoice.js — Browser Web Speech API hook
 * Handles: voice INPUT (microphone) + voice OUTPUT (browser TTS)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import useJarvisStore from '../store/jarvisStore'

// ── Browser TTS (speak any text aloud in browser) ─────────────────────────────
export function speakText(text, onStart, onEnd) {
  if (!window.speechSynthesis || !text) return
  // Cancel any ongoing speech
  window.speechSynthesis.cancel()

  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'en-US'
  utter.rate = 1.05
  utter.pitch = 0.95
  utter.volume = 1.0

  // Pick a natural voice if available
  const voices = window.speechSynthesis.getVoices()
  const preferred = voices.find(v =>
    v.name.includes('Google') || v.name.includes('Microsoft') || v.lang === 'en-US'
  )
  if (preferred) utter.voice = preferred

  utter.onstart  = () => { if (onStart) onStart() }
  utter.onend    = () => { if (onEnd)   onEnd()   }
  utter.onerror  = () => { if (onEnd)   onEnd()   }

  window.speechSynthesis.speak(utter)
}

// ── Voice Input Hook ───────────────────────────────────────────────────────────
export function useVoice(onResult) {
  const recognitionRef = useRef(null)
  const restartRef     = useRef(false)
  const { isListening, setListening, setSpeaking } = useJarvisStore()
  const [isSupported]  = useState(
    () => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
  )

  // Build recognition instance once
  useEffect(() => {
    if (!isSupported) return

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous      = false
    rec.interimResults  = false
    rec.lang            = 'en-US'
    rec.maxAlternatives = 1

    rec.onstart = () => {
      setListening(true)
    }

    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map(r => r[0].transcript)
        .join(' ')
        .trim()
      setListening(false)
      if (transcript && onResult) onResult(transcript)
    }

    rec.onspeechend = () => {
      rec.stop()
    }

    rec.onend = () => {
      setListening(false)
      // Auto-restart if user held the button
      if (restartRef.current) {
        restartRef.current = false
        try { rec.start() } catch (_) {}
      }
    }

    rec.onerror = (e) => {
      console.warn('[Voice] Error:', e.error)
      setListening(false)
    }

    recognitionRef.current = rec

    // Load voices (some browsers are async)
    window.speechSynthesis?.getVoices()
    window.speechSynthesis?.addEventListener?.('voiceschanged', () =>
      window.speechSynthesis.getVoices()
    )
  }, [isSupported, onResult, setListening])

  const startListening = useCallback(() => {
    if (!isSupported) {
      alert('Speech recognition is not supported in this browser. Use Chrome.')
      return
    }
    if (isListening) return
    try {
      recognitionRef.current?.abort()
      setTimeout(() => {
        try {
          recognitionRef.current?.start()
        } catch (e) {
          console.warn('[Voice] Delayed start error:', e)
        }
      }, 100)
    } catch (e) {
      console.warn('[Voice] Start error:', e)
    }
  }, [isSupported, isListening])

  const stopListening = useCallback(() => {
    restartRef.current = false
    recognitionRef.current?.stop()
    setListening(false)
  }, [setListening])

  // Speak a response and update speaking state
  const speak = useCallback((text) => {
    if (!text) return
    setSpeaking(true)
    speakText(
      text,
      () => setSpeaking(true),
      () => setSpeaking(false)
    )
  }, [setSpeaking])

  return { isListening, startListening, stopListening, isSupported, speak }
}
