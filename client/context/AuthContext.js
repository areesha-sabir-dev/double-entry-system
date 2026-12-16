"use client"

import { createContext, useEffect, useMemo, useSyncExternalStore } from "react"
import { usePathname, useRouter } from "next/navigation"
import toast from "react-hot-toast"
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

  // LOGIN / SIGNUP return true on success; errors are shown as a toast
  const authenticate = async (url, data, fallbackMessage) => {
    try {
      const res = await API.post(url, data)
      saveAuth(res.data.token, res.data.user)
      return true
    } catch (error) {
      toast.error(error.response?.data?.message || fallbackMessage)
      return false
    }
  }

  const login = (data) => authenticate("/auth/login", data, "Login failed")

  // SIGNUP creates the account only; the new user then logs in on the login page
  const signup = async (data) => {
    try {
      await API.post("/auth/signup", data)
      toast.success("Account created. Please log in.")
      return true
    } catch (error) {
      toast.error(error.response?.data?.message || "Signup failed")
      return false
    }
  }

  // Public demo: log in to the shared demo account, no password needed
  const demoLogin = () => authenticate("/auth/demo", {}, "Could not start the demo")

  // Save the user and new token returned after a profile change
  const updateUser = (freshUser, freshToken) => saveAuth(freshToken || getToken(), freshUser)

  // LOGOUT
  const logout = () => {
    clearAuth()
  }

  // Protected pages render only once a login is confirmed; public pages render unless redirecting away
  const canRender = isPublic ? status !== "authenticated" : status === "authenticated"

  return (
    <AuthContext.Provider value={{ user, login, signup, demoLogin, logout, updateUser }}>
      {canRender ? children : null}
    </AuthContext.Provider>
  )
}
