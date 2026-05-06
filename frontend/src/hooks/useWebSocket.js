/**
 * useWebSocket.js — WebSocket hook for real-time Jarvies backend communication
 */
import { useEffect, useRef, useCallback } from 'react'
import useJarvisStore from '../store/jarvisStore'

const WS_URL = 'ws://localhost:8000/api/ws'
const RECONNECT_DELAY = 3000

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
          if (data.system) setSystemInfo(data.system)
          addNotification({ type: 'success', text: 'Jarvies 2.0 connected' })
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

        case 'response':
          addMessage({ role: 'assistant', content: data.text })
          setProcessing(false)
          if (onResponse) onResponse(data.text)
          break

        case 'pong':
          break

        default:
          console.log('[WS] Unknown message type:', data.type)
      }
    } catch (e) {
      console.error('[WS] Parse error:', e)
    }
  }, [addMessage, setActivePlan, clearPlan, addNotification, setSystemInfo, setProcessing])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      addNotification({ type: 'success', text: 'Connected to Jarvies backend' })
      if (reconnectRef.current) {
        clearInterval(reconnectRef.current)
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

  useEffect(() => {
    connect()
    const pingInterval = setInterval(ping, 25000)
    return () => {
      clearInterval(pingInterval)
      if (reconnectRef.current) clearTimeout(reconnectRef.current)
      wsRef.current?.close()
    }
  }, [connect, ping])

  return { sendCommand }
}
