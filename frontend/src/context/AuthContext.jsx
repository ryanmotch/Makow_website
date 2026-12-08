import { createContext, useContext, useState, useCallback, useEffect } from 'react'

const AuthContext = createContext(null)

const API = `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api`

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('makow_token'))
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem('makow_token')
    if (!t) return null
    try { return JSON.parse(atob(t.split('.')[1])) } catch { return null }
  })

  const login = useCallback((tok, usr) => {
    localStorage.setItem('makow_token', tok)
    setToken(tok)
    setUser(usr)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('makow_token')
    setToken(null)
    setUser(null)
  }, [])

  const apiFetch = useCallback(async (method, path, body = null, isForm = false) => {
    const opts = {
      method,
      headers: { Authorization: token ? `Bearer ${token}` : '' },
    }
    if (body && !isForm) {
      opts.headers['Content-Type'] = 'application/json'
      opts.body = JSON.stringify(body)
    } else if (body && isForm) {
      opts.body = body
    }
    const res = await fetch(API + path, opts)
    // Errors from the hosting layer (e.g. 413 Payload Too Large) may not be JSON.
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      const fallback = res.status === 413 ? 'The attached files are too large.' : 'Request failed'
      throw Object.assign(new Error(json.error || fallback), { status: res.status })
    }
    return json
  }, [token])

  // Fetches an authenticated file and saves it in the browser under fileName.
  const apiDownload = useCallback(async (path, fileName) => {
    const res = await fetch(API + path, { headers: { Authorization: token ? `Bearer ${token}` : '' } })
    if (!res.ok) {
      const json = await res.json().catch(() => ({}))
      throw Object.assign(new Error(json.error || 'Download failed'), { status: res.status })
    }
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [token])

  // Pull a fresh token so is_paid reflects the DB (e.g. after paying or cancelling).
  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch('POST', '/token/refresh')
      login(res.token, res.user)
    } catch (ex) {
      if (ex.status === 401) logout()
    }
  }, [apiFetch, login, logout])

  // Refresh once on load. Depends only on whether a token exists, so the new
  // token from refresh() doesn't trigger another round.
  const hasToken = !!token
  useEffect(() => { if (hasToken) refresh() }, [hasToken]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AuthContext.Provider value={{ user, token, login, logout, apiFetch, apiDownload, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
