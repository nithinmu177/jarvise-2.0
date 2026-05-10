import { useCallback, useEffect, useRef, useState } from 'react'
import useJarvisStore from '../store/jarvisStore'

export function speakText(text, onEnd) {
  if (!window.speechSynthesis || !text) {
    onEnd?.()
    return
  }

  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'en-US'
  utter.rate = 1.08
  utter.onend = () => onEnd?.()
  utter.onerror = () => onEnd?.()
  window.speechSynthesis.speak(utter)
}

function normalizeSpeech(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function speechErrorMessage(error) {
  const messages = {
    'not-allowed': 'Microphone blocked. Allow mic permission in your browser.',
    'service-not-allowed': 'Speech service blocked. Use Chrome or Edge on localhost.',
    'audio-capture': 'No microphone found. Check Windows input device.',
    network: 'Speech recognition network error.',
    'no-speech': 'No speech detected. Try again closer to the mic.',
  }
  return messages[error] || `Microphone error: ${error || 'unknown'}`
}

const FAST_SILENCE_MS = 180
const RESTART_MS = 25
const DUPLICATE_WINDOW_MS = 900

export function useVoice(onResult) {
  const {
    isListening,
    setListening,
    setSpeaking,
    setInterimTranscript,
    setMicStatus,
    setMicError,
  } = useJarvisStore()

  const recognitionRef = useRef(null)
  const queueRef = useRef([])
  const isSpeakingRef = useRef(false)
  const shouldListenRef = useRef(false)
  const lastSpokenRef = useRef('')
  const lastCommandRef = useRef({ text: '', at: 0 })
  const silenceTimerRef = useRef(null)
  const onResultRef = useRef(onResult)
  const [isSupported] = useState(() => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window)

  useEffect(() => {
    onResultRef.current = onResult
  }, [onResult])

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel()
    queueRef.current = []
    isSpeakingRef.current = false
    setSpeaking(false)
  }, [setSpeaking])

  const restartRecognition = useCallback((delay = RESTART_MS) => {
    if (!shouldListenRef.current) return
    window.setTimeout(() => {
      if (!shouldListenRef.current) return
      try {
        recognitionRef.current?.start()
      } catch {}
    }, delay)
  }, [])

  const commitTranscript = useCallback((text, rec) => {
    const captured = String(text || '').trim()
    const normalized = normalizeSpeech(captured)
    if (normalized.length < 3) return

    const now = Date.now()
    if (lastCommandRef.current.text === normalized && now - lastCommandRef.current.at < DUPLICATE_WINDOW_MS) {
      return
    }

    lastCommandRef.current = { text: normalized, at: now }
    setInterimTranscript('')
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    try { rec?.stop?.() } catch {}
    onResultRef.current?.(captured)
  }, [setInterimTranscript])

  const createRecognition = useCallback(() => {
    if (!isSupported) {
      setMicStatus('unsupported')
      setMicError('Voice needs Chrome or Microsoft Edge.')
      return null
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.lang = 'en-US'

    rec.onstart = () => {
      setListening(true)
      setMicStatus('listening')
      setMicError('')
    }

    rec.onresult = (event) => {
      let interim = ''
      let final = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) final += transcript
        else interim += transcript
      }

      const heard = normalizeSpeech(`${final} ${interim}`)
      const spoken = normalizeSpeech(lastSpokenRef.current)
      const likelyEcho = spoken && heard && (
        spoken.includes(heard) ||
        heard.includes(spoken.slice(0, Math.min(spoken.length, 80)))
      )

      if ((isSpeakingRef.current || window.speechSynthesis?.speaking) && likelyEcho) {
        setInterimTranscript('')
        return
      }

      if ((isSpeakingRef.current || window.speechSynthesis?.speaking) && heard.length > 2) {
        stopSpeaking()
      }

      if (interim) {
        setInterimTranscript(interim)
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = setTimeout(() => {
          commitTranscript(interim, rec)
        }, FAST_SILENCE_MS)
      }

      if (final) {
        commitTranscript(final, rec)
      }
    }

    rec.onerror = (event) => {
      const message = speechErrorMessage(event.error)
      setMicError(message)
      setMicStatus(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'blocked' : 'error')
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldListenRef.current = false
      }
    }

    rec.onend = () => {
      setListening(false)
      setInterimTranscript('')
      if (!shouldListenRef.current || isSpeakingRef.current || window.speechSynthesis?.speaking) return
      restartRecognition()
    }

    return rec
  }, [commitTranscript, isSupported, restartRecognition, setInterimTranscript, setListening, setMicError, setMicStatus, stopSpeaking])

  useEffect(() => {
    recognitionRef.current = createRecognition()
    return () => {
      shouldListenRef.current = false
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
      recognitionRef.current?.abort?.()
      recognitionRef.current?.stop?.()
    }
  }, [createRecognition])

  const startListening = useCallback(async () => {
    if (!isSupported) {
      setMicStatus('unsupported')
      setMicError('Voice needs Chrome or Microsoft Edge.')
      return false
    }

    setMicStatus('requesting')
    setMicError('')

    try {
      const stream = await navigator.mediaDevices?.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      stream?.getTracks().forEach((track) => track.stop())
    } catch (error) {
      setMicStatus('blocked')
      setMicError(error?.name === 'NotFoundError'
        ? 'No microphone found. Check Windows input device.'
        : 'Microphone permission blocked. Click the lock icon in the address bar and allow microphone.')
      return false
    }

    shouldListenRef.current = true
    try {
      recognitionRef.current?.abort?.()
      recognitionRef.current = createRecognition()
      recognitionRef.current?.start()
      return true
    } catch {
      setMicStatus('listening')
      restartRecognition()
      return true
    }
  }, [createRecognition, isSupported, restartRecognition, setMicError, setMicStatus])

  const stopListening = useCallback(() => {
    shouldListenRef.current = false
    recognitionRef.current?.stop?.()
    setListening(false)
    setMicStatus('idle')
  }, [setListening, setMicStatus])

  const processQueue = useCallback(() => {
    if (queueRef.current.length === 0 || (isSpeakingRef.current && window.speechSynthesis?.speaking)) {
      if (queueRef.current.length === 0) setSpeaking(false)
      return
    }

    isSpeakingRef.current = true
    setSpeaking(true)
    const text = queueRef.current.shift()
    lastSpokenRef.current = text
    speakText(text, () => {
      isSpeakingRef.current = false
      if (queueRef.current.length === 0) {
        setSpeaking(false)
        if (shouldListenRef.current) {
          restartRecognition(35)
        }
      } else {
        setTimeout(processQueue, 50)
      }
    })
  }, [restartRecognition, setSpeaking])

  const speak = useCallback((text) => {
    if (!text) return
    queueRef.current = [String(text).trim()]
    processQueue()
  }, [processQueue])

  return { isListening, startListening, stopListening, isSupported, speak, stopSpeaking }
}
