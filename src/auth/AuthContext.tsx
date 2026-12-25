import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, login, register, verifyOtp } from '../api/auth'
import { tokenStore } from '../api/client'
import type { User } from '../types'

type AuthContextValue = {
  user: User | null
  loading: boolean
  loginWithPassword: (email: string, password: string) => Promise<void>
  loginWithOtp: (email: string, code: string) => Promise<void>
  signup: (email: string, password: string, firstName: string, lastName: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const refresh = tokenStore.getRefresh()
    if (!refresh) {
      setLoading(false)
      return
    }
    getMe()
      .then(setUser)
      .catch(() => {
        tokenStore.clear()
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      async loginWithPassword(email, password) {
        const data = await login(email, password)
        tokenStore.set(data.tokens.access, data.tokens.refresh)
        setUser(data.user)
      },
      async loginWithOtp(email, code) {
        const data = await verifyOtp(email, code)
        tokenStore.set(data.tokens.access, data.tokens.refresh)
        setUser(data.user)
      },
      async signup(email, password, firstName, lastName) {
        const data = await register({
          email,
          password,
          first_name: firstName,
          last_name: lastName,
        })
        tokenStore.set(data.tokens.access, data.tokens.refresh)
        setUser(data.user)
      },
      logout() {
        tokenStore.clear()
        setUser(null)
      },
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
