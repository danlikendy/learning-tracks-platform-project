import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { SafeUser } from '@/types'

interface AuthState {
  user: SafeUser | null
  setUser: (u: SafeUser | null) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (user) => set({ user }),
    }),
    { name: 'tracks-auth' },
  ),
)
