/**
 * useWebSocket.js — WebSocket hook for real-time Jarvies backend communication
 */
import { useEffect, useRef, useCallback } from 'react'
import useJarvisStore from '../store/jarvisStore'

const WS_URL = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/ws`
const RECONNECT_DELAY = 3000

function normalizeSystemInfo(system) {
  if (!system) return null
  if (typeof system === 'object') return system

  const text = String(system)
  const cpu = Number(text.match(/CPU:\s*([\d.]+)/i)?.[1] || 62)
  const ram = Number(text.match(/RAM:\s*([\d.]+)/i)?.[1] || 48)
  const disk = Number(text.match(/Disk:\s*([\d.]+)/i)?.[1] || 51)
  const battery = Number(text.match(/Battery:\s*([\d.]+)/i)?.[1] || 89)
  const charging = /charging/i.test(text)

  return {
    cpu,
    ram_used: ram,
    disk,
    battery,
    charging,
    raw: text,
  }
}

export function useWebSocket(onResponse) {
  const wsRef = useRef(null)
  const reconnectRef = useRef(null)
  const {
    setConnected, addMessage, setActivePlan, clearPlan,
    addNotification, setSystemInfo, setProcessing,
  } = useJarvisStore()

  const handleMessage = useCallback((event) => {
    try {
      const data = JSON.parse(event.data)

      switch (data.type) {
        case 'connected':
          addMessage({ role: 'assistant', content: data.message })
          if (data.system) setSystemInfo(normalizeSystemInfo(data.system))
          if (data.auth) useJarvisStore.getState().setAuthStatus(data.auth)
          if (data.access) useJarvisStore.getState().setAccessSettings(data.access)
          addNotification({ type: 'success', text: 'Jarvies 2.0 connected' })
          break

        case 'auth_required':
          useJarvisStore.getState().setAuthStatus('denied')
          addMessage({ role: 'system', content: data.message || 'Face verification required.' })
          addNotification({ type: 'warning', text: 'Face verification required' })
          break

        case 'plan_start':
          setActivePlan(data)
          setProcessing(true)
          addNotification({ type: 'info', text: `Task: ${data.goal}` })
          break

        case 'task_update': {
          const cur = useJarvisStore.getState().activePlan
          if (cur) setActivePlan({ ...cur, lastStep: data.step })
          break
        }

        case 'plan_complete':
          clearPlan()
          setProcessing(false)
          break

        case 'response_start':
          addMessage({ role: 'assistant', content: '' })
          setProcessing(true)
          wsRef.current._fullResponse = ''
          break

        case 'response_chunk': {
          const cur = useJarvisStore.getState().messages
          const last = cur[cur.length - 1]
          const newContent = last.content + data.text
          useJarvisStore.getState().updateLastMessage(newContent)
          wsRef.current._fullResponse = newContent
          break
        }

        case 'response_end': {
          setProcessing(false)
          if (data.emotion) useJarvisStore.getState().setUserEmotion(data.emotion)
          const fullResponse = (data.text || wsRef.current._fullResponse || '').trim()
          if (fullResponse && onResponse) {
            onResponse(fullResponse)
          }
          wsRef.current._fullResponse = ''
          break
        }

        case 'system_update':
          if (data.system) setSystemInfo(normalizeSystemInfo(data.system))
          if (data.emotion) useJarvisStore.getState().setUserEmotion(data.emotion)
          if (data.auth) useJarvisStore.getState().setAuthStatus(data.auth)
          if (data.access) useJarvisStore.getState().setAccessSettings(data.access)
          break

        case 'pong':
          break

        default:
          console.log('[WS] Unknown message type:', data.type)
      }
    } catch (e) {
      console.error('[WS] Parse error:', e)
    }
  }, [addMessage, setActivePlan, clearPlan, addNotification, setSystemInfo, setProcessing, onResponse])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      addNotification({ type: 'success', text: 'Connected to Jarvies backend' })
      if (reconnectRef.current) {
        clearTimeout(reconnectRef.current)
        reconnectRef.current = null
      }
    }

    ws.onmessage = handleMessage

    ws.onclose = () => {
      setConnected(false)
      addNotification({ type: 'warning', text: 'Connection lost — reconnecting...' })
      reconnectRef.current = setTimeout(connect, RECONNECT_DELAY)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [handleMessage, setConnected, addNotification])

  const sendCommand = useCallback((text) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'command', text }))
      return true
    }
    return false
  }, [])

  const ping = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'ping' }))
    }
  }, [])

  const sendAction = useCallback((action) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'system_action', action }))
      return true
    }
    return false
  }, [])

  useEffect(() => {
    connect()
    const pingInterval = setInterval(ping, 25000)
    return () => {
      clearInterval(pingInterval)
      if (reconnectRef.current) clearTimeout(reconnectRef.current)
      wsRef.current?.close()
    }
  }, [connect, ping])

  return { sendCommand, sendAction }
}
