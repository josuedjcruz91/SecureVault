import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from '../services/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const refresh = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const data = await api('/auth/session')
      if (id === requestId.current) setUser(data.user)
    } catch (error) {
      if (id !== requestId.current) return
      setUser(null)
      if (error.status !== 401) setError(error.message)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  async function signIn(values) {
    const data = await api('/auth/login', 'POST', values)
    requestId.current += 1
    setLoading(false)
    setError('')
    setUser(data.user)
  }

  async function signOut() {
    await api('/auth/logout', 'POST')
    requestId.current += 1
    setLoading(false)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, error, refresh, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
