"use client"

import { createContext, useEffect, useMemo, useSyncExternalStore } from "react"
import { usePathname, useRouter } from "next/navigation"
import API from "../services/api"
import { getToken, getUserJson, saveAuth, clearAuth, subscribe } from "../utils/authStore"

export const AuthContext = createContext()

// Pages anyone can open; every other page requires login.
const PUBLIC_PATHS = ["/login", "/signup"]

// On the server (and during hydration) the login state is unknown.
const unknown = () => undefined

export const AuthProvider = ({ children }) => {

  const router = useRouter()
  const pathname = usePathname()

  const token = useSyncExternalStore(subscribe, getToken, unknown)
  const userJson = useSyncExternalStore(subscribe, getUserJson, unknown)

  const user = useMemo(() => {
    try {
      return userJson ? JSON.parse(userJson) : null
    } catch {
      return null
    }
  }, [userJson])

  const status = token === undefined ? "loading" : token ? "authenticated" : "guest"
  const isPublic = PUBLIC_PATHS.includes(pathname)

  // Send logged-out visitors to /login and logged-in users away from /login and /signup
  useEffect(() => {
    if (status === "guest" && !isPublic) router.replace("/login")
    if (status === "authenticated" && isPublic) router.replace("/dashboard")
  }, [status, isPublic, router])

  // Refresh the saved user (e.g. role changes) once per login
  useEffect(() => {
    if (!token) return
    let cancelled = false
    API.get("/auth/me")
      .then((res) => {
        const fresh = JSON.stringify(res.data.user)
        if (!cancelled && fresh !== getUserJson()) saveAuth(token, res.data.user)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [token])

  // The server's own message, or a plain one when it could not be reached
  const errorMessage = (error, fallback) =>
    error.response?.data?.message || (error.response ? fallback : "Could not reach the server. Check your internet and try again.")

  // Login, signup and the demo return { ok: true } or { ok: false, message }.
  // The login and signup pages show the message on the form itself, not as a pop-up.
  const authenticate = async (url, data, fallbackMessage) => {
    try {
      const res = await API.post(url, data)
      saveAuth(res.data.token, res.data.user)
      return { ok: true }
    } catch (error) {
      return { ok: false, message: errorMessage(error, fallbackMessage) }
    }
  }

  const login = (data) => authenticate("/auth/login", data, "Login failed. Please try again.")

  // SIGNUP creates the account only; the new user then logs in on the login page
  const signup = async (data) => {
    try {
      await API.post("/auth/signup", data)
      return { ok: true }
    } catch (error) {
      return { ok: false, message: errorMessage(error, "Signup failed. Please try again.") }
    }
  }

  // Public demo: log in to the shared demo account, no password needed
  const demoLogin = () => authenticate("/auth/demo", {}, "Could not start the demo")

  // LOGOUT
  const logout = () => {
    clearAuth()
  }

  // Protected pages render only once a login is confirmed; public pages render unless redirecting away
  const canRender = isPublic ? status !== "authenticated" : status === "authenticated"

  return (
    <AuthContext.Provider value={{ user, login, signup, demoLogin, logout }}>
      {canRender ? children : null}
    </AuthContext.Provider>
  )
}
