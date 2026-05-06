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
  systemInfo: null,
  setSystemInfo: (info) => set({ systemInfo: info }),

  // ── Voice State ───────────────────────────────────────
  isListening: false,
  isSpeaking: false,
  setListening: (v) => set({ isListening: v }),
  setSpeaking: (v) => set({ isSpeaking: v }),

  // ── Input ─────────────────────────────────────────────
  inputText: '',
  interimTranscript: '',
  setInputText: (t) => set({ inputText: t }),
  setInterimTranscript: (t) => set({ interimTranscript: t }),

  // ── Loading ───────────────────────────────────────────
  isProcessing: false,
  setProcessing: (v) => set({ isProcessing: v }),
}))

export default useJarvisStore
