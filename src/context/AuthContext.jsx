import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authApi, getToken, getUser, setToken, setUser, removeToken, removeUser } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(getUser)
  const [loading, setLoading] = useState(!!getToken())

  // Verify token on mount
  useEffect(() => {
    if (!getToken()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false)
      return
    }
    authApi.me()
      .then(u => { setUserState(u); setUser(u) })
      .catch(() => { removeToken(); removeUser(); setUserState(null) })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await authApi.login({ email, password })
    setToken(data.access_token)
    setUser(data.user)
    setUserState(data.user)
    return data
  }, [])

  const register = useCallback(async (email, password, full_name) => {
    const data = await authApi.register({ email, password, full_name })
    setToken(data.access_token)
    setUser(data.user)
    setUserState(data.user)
    return data
  }, [])

  const logout = useCallback(() => {
    removeToken(); removeUser(); setUserState(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const u = await authApi.me()
    setUser(u); setUserState(u)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
