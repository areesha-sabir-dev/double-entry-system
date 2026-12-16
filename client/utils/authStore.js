// Keeps the login token and user in localStorage and notifies React when they change.
const AUTH_EVENT = "auth-change"

export const getToken = () => localStorage.getItem("token")
export const getUserJson = () => localStorage.getItem("user")

const notify = () => window.dispatchEvent(new Event(AUTH_EVENT))

export const saveAuth = (token, user) => {
  localStorage.setItem("token", token)
  localStorage.setItem("user", JSON.stringify(user))
  notify()
}

export const clearAuth = () => {
  localStorage.removeItem("token")
  localStorage.removeItem("user")
  notify()
}

// Fires on changes in this tab (AUTH_EVENT) and in other tabs ("storage").
export const subscribe = (callback) => {
  window.addEventListener(AUTH_EVENT, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(AUTH_EVENT, callback)
    window.removeEventListener("storage", callback)
  }
}

// Set by the signup page (in sessionStorage) so the login page can say the
// new account is ready and fill in its email
export const SIGNED_UP_KEY = "signed-up-email"
