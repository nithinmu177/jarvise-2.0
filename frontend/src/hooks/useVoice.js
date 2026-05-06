/**
 * useVoice.js — Browser Web Speech API hook for voice input
 */
import { useCallback, useEffect, useRef } from 'react'
import useJarvisStore from '../store/jarvisStore'

export function useVoice(onResult) {
  const recognitionRef = useRef(null)
  const { isListening, setListening } = useJarvisStore()

  const isSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window

  useEffect(() => {
    if (!isSupported) return
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = 'en-US'

    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript
      setListening(false)
      if (onResult) onResult(transcript)
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)

    recognitionRef.current = recognition
  }, [isSupported, onResult, setListening])

  const startListening = useCallback(() => {
    if (!isSupported || isListening) return
    try {
      recognitionRef.current?.start()
      setListening(true)
    } catch (e) {
      console.warn('[Voice] Start error:', e)
    }
  }, [isSupported, isListening, setListening])

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [setListening])

  return { isListening, startListening, stopListening, isSupported }
}
