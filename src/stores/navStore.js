import { create } from 'zustand'

export const PAGES = {
  DASHBOARD: 'dashboard',
  ASSETS: 'assets',
  TRANSACTIONS: 'transactions',
  GOALS: 'goals',
  REPORTS: 'reports',
  SETTINGS: 'settings',
}

/** 'absolute' shows ₹ gain + %; 'xirr' shows annualised XIRR % */
export const RETURNS_MODES = { ABSOLUTE: 'absolute', XIRR: 'xirr' }

export const useNavStore = create((set) => ({
  currentPage: PAGES.DASHBOARD,
  navigate: (page) => set({ currentPage: page }),

  returnsMode: RETURNS_MODES.ABSOLUTE,
  setReturnsMode: (mode) => set({ returnsMode: mode }),
}))
