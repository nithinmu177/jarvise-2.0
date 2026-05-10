/**
 * jarvisStore.js — Global state management using Zustand
 */
import { create } from 'zustand'

const useJarvisStore = create((set, get) => ({
  // ── Connection ────────────────────────────────────────
  connected: false,
  setConnected: (v) => set({ connected: v }),

  // ── Conversation Log ──────────────────────────────────
  messages: [],
  addMessage: (msg) =>
    set((s) => ({
      messages: [...s.messages, { ...msg, id: Date.now() + Math.random() }].slice(-100),
    })),
  updateLastMessage: (content) =>
    set((s) => {
      if (s.messages.length === 0) return s
      const last = { ...s.messages[s.messages.length - 1], content }
      return { messages: [...s.messages.slice(0, -1), last] }
    }),
  clearMessages: () => set({ messages: [] }),

  // ── Active Tasks ──────────────────────────────────────
  activePlan: null,
  setActivePlan: (plan) => set({ activePlan: plan }),
  clearPlan: () => set({ activePlan: null }),

  // ── Notifications ─────────────────────────────────────
  notifications: [],
  addNotification: (n) =>
    set((s) => ({
      notifications: [{ ...n, id: Date.now(), ts: new Date() }, ...s.notifications].slice(0, 20),
    })),
  clearNotifications: () => set({ notifications: [] }),

  // ── System Info ───────────────────────────────────────
  systemInfo: {
    cpu: 62,
    ram_used: 48,
    disk: 51,
    battery: 89,
    charging: true,
  },
  setSystemInfo: (info) => set({ systemInfo: info }),

  // ── Voice State ───────────────────────────────────────
  isListening: false,
  isSpeaking: false,
  micStatus: 'idle',
  micError: '',
  setListening: (v) => set({ isListening: v }),
  setSpeaking: (v) => set({ isSpeaking: v }),
  setMicStatus: (status) => set({ micStatus: status }),
  setMicError: (error) => set({ micError: error }),

  // ── Input ─────────────────────────────────────────────
  inputText: '',
  interimTranscript: '',
  setInputText: (t) => set({ inputText: t }),
  setInterimTranscript: (t) => set({ interimTranscript: t }),

  // ── Wake State ─────────────────────────────────────────
  isAwake: false,
  setAwake: (v) => set({ isAwake: v }),

  // ── Loading ───────────────────────────────────────────
  isProcessing: false,
  setProcessing: (v) => set({ isProcessing: v }),

  // ── User Identity & Emotion ────────────────────────────
  userEmotion: 'neutral',
  authStatus: 'scanning', // 'unverified' | 'scanning' | 'verified' | 'denied'
  accessSettings: {
    face_recognition: true,
    voice_recognition: true,
    trusted_user_only: true,
    data_privacy: true,
  },
  setUserEmotion: (e) => set({ userEmotion: e }),
  setAuthStatus: (s) => set({ authStatus: s }),
  setAccessSettings: (next) =>
    set((s) => ({ accessSettings: { ...s.accessSettings, ...next } })),
}))

export default useJarvisStore
