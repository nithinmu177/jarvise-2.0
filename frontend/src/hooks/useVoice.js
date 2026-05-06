/**
 * useVoice.js — Browser Web Speech API hook
 * Handles: voice INPUT (microphone) + voice OUTPUT (browser TTS)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import useJarvisStore from '../store/jarvisStore'

// ── Browser TTS (speak any text aloud in browser) ─────────────────────────────
export function speakText(text, onStart, onEnd) {
  if (!window.speechSynthesis || !text) return
  
  // Ensure we are in a clean state
  window.speechSynthesis.pause();
  window.speechSynthesis.cancel();
  
  // Fix for Chrome/Edge where speech may get stuck
  if (window.speechSynthesis.speaking) {
      window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
  }

  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'en-US'
  utter.rate = 1.05
  utter.pitch = 0.95
  utter.volume = 1.0

  // Reload voices just in case
  const voices = window.speechSynthesis.getVoices()
  const preferred = voices.find(v =>
    v.name.includes('Google') || v.name.includes('Microsoft') || v.lang === 'en-US'
  )
  if (preferred) utter.voice = preferred

  utter.onstart  = () => { if (onStart) onStart() }
  utter.onend    = () => { if (onEnd)   onEnd()   }
  utter.onerror  = (e) => { 
    console.warn('[Voice] Synthesis error:', e)
    if (onEnd) onEnd() 
  }

  // Small timeout to let the cancel take effect
  setTimeout(() => {
    window.speechSynthesis.speak(utter)
  }, 50)
}

// ── Voice Input Hook ───────────────────────────────────────────────────────────
export function useVoice(onResult) {
  const recognitionRef = useRef(null)
  const restartRef     = useRef(false)
  const { isListening, setListening, setSpeaking, setInterimTranscript } = useJarvisStore()
  const [isSupported]  = useState(
    () => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
  )

  // Build recognition instance once
  useEffect(() => {
    if (!isSupported) return

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous      = false
    rec.interimResults  = true
    rec.lang            = 'en-US'
    rec.maxAlternatives = 1

    rec.onstart = () => {
      setListening(true)
    }

    rec.onresult = (e) => {
      let interim = ''
      let final = ''

      for (let i = e.resultIndex; i < e.results.length; i++) {
        const transcript = e.results[i][0].transcript
        if (e.results[i].isFinal) final += transcript
        else interim += transcript
      }

      if (interim) setInterimTranscript(interim)

      if (final) {
        setInterimTranscript('')
        setListening(false)
        if (onResult) onResult(final.trim())
      }
    }

    rec.onspeechend = () => {
      rec.stop()
    }

    rec.onend = () => {
      setListening(false)
      setInterimTranscript('')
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

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [setSpeaking])

  return { isListening, startListening, stopListening, isSupported, speak, stopSpeaking }
}
