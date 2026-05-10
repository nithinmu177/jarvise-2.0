import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, ShieldCheck, Upload, Unlock } from 'lucide-react'
import toast from 'react-hot-toast'
import useJarvisStore from '../store/jarvisStore'

export default function FaceRecognition() {
  const fileRef = useRef(null)
  const [faceSrc, setFaceSrc] = useState('')
  const [busy, setBusy] = useState(false)
  const [password, setPassword] = useState('')
  const [trustedUser, setTrustedUser] = useState('Nitin')
  const { authStatus, setAuthStatus, addNotification } = useJarvisStore()
  const verified = authStatus === 'verified'

  const refreshFace = async () => {
    try {
      const statusRes = await fetch('/api/face/status')
      const status = await statusRes.json()
      setAuthStatus(status.authorized ? 'verified' : status.enrolled ? 'scanning' : 'unverified')
      if (status.user) setTrustedUser(status.user)
      if (status.enrolled) setFaceSrc(`/api/face/owner-image?t=${Date.now()}`)
    } catch {
      setAuthStatus('denied')
    }
  }

  useEffect(() => {
    refreshFace()
  }, [])

  const verifyFace = async () => {
    setBusy(true)
    setAuthStatus('scanning')
    try {
      const res = await fetch('/api/face/verify', { method: 'POST' })
      const data = await res.json()
      setAuthStatus(data.authorized ? 'verified' : 'denied')
      addNotification({ type: data.authorized ? 'success' : 'warning', text: data.message })
      toast[data.authorized ? 'success' : 'error'](data.message)
    } catch {
      setAuthStatus('denied')
      toast.error('Face verification failed')
    } finally {
      setBusy(false)
    }
  }

  const unlockWithPassword = async () => {
    if (!password.trim()) {
      toast.error('Enter password')
      return
    }
    setBusy(true)
    try {
      const res = await fetch('/api/face/password-unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Wrong password')
      setAuthStatus('verified')
      addNotification({ type: 'success', text: data.message })
      toast.success(data.message)
    } catch (error) {
      toast.error(error.message || 'Unlock failed')
    } finally {
      setBusy(false)
    }
  }

  const uploadFace = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (password !== '26012811') {
      toast.error('Wrong password')
      event.target.value = ''
      return
    }
    setBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`/api/face/enroll-image?password=${encodeURIComponent(password)}`, {
        method: 'POST',
        body: form,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || 'Could not add face')
      setTrustedUser(data.user || 'Nitin')
      setAuthStatus('verified')
      setFaceSrc(`/api/face/owner-image?t=${Date.now()}`)
      addNotification({ type: 'success', text: data.message || 'Face handover complete.' })
      toast.success(data.message || 'Face handover complete.')
    } catch (error) {
      toast.error(error.message || 'Could not add face')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  return (
    <div className="hud-panel face-panel">
      <div className="hud-header">
        <span>Face Recognition</span>
        <span className={verified ? 'authorized' : 'scanning'}>
          {verified ? `Authorized: ${trustedUser.toUpperCase()}` : authStatus === 'unverified' ? 'Add Face' : 'Scanning'}
        </span>
      </div>

      <div className="face-body">
        <div className="face-scan">
          <div className="scan-corners" />
          <motion.div
            className="face-line"
            animate={{ top: ['12%', '86%', '12%'] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }}
          />
          {faceSrc ? (
            <img className="owner-face" src={faceSrc} alt={`${trustedUser} enrolled face`} />
          ) : (
            <div className="digital-face">
              <div className="hair" />
              <div className="head" />
              <div className="neck" />
              <div className="shoulders" />
              <div className="eye left" />
              <div className="eye right" />
              <div className="nose" />
              <div className="mouth" />
              {[...Array(30)].map((_, i) => <span key={i} className={`node n${i}`} />)}
            </div>
          )}
        </div>

        <div className="face-stats">
          <p><span>Match:</span><strong>{verified ? '98.7%' : '--'}</strong></p>
          <p><span>User:</span><strong>{trustedUser}</strong></p>
          <p><span>Access:</span><strong>{verified ? 'Granted' : 'Locked'}</strong></p>
          <div className="face-password-inline">
            <input
              type="password"
              inputMode="numeric"
              placeholder="26012811"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="face-actions">
            <button onClick={verifyFace} disabled={busy} title="Verify with webcam">
              <Camera size={13} /> Verify
            </button>
            <button onClick={unlockWithPassword} disabled={busy} title="Unlock system with password">
              <Unlock size={13} /> Unlock
            </button>
            <button onClick={() => fileRef.current?.click()} disabled={busy} title="Handover trusted face">
              <Upload size={13} /> Handover
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={uploadFace} />
          </div>
          <div className={`secure-chip ${verified ? '' : 'locked'}`}>
            <ShieldCheck size={22} />
            <span>{verified ? 'Secure Session Active' : 'Voice Locked'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
