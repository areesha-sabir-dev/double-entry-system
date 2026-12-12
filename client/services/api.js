import axios from "axios"
import { getToken, clearAuth } from "../utils/authStore"

export const SERVER_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"

const API = axios.create({
 baseURL: `${SERVER_URL}/api`
})

API.interceptors.request.use((req)=>{

 const token = getToken()

 if(token){
  req.headers.Authorization = `Bearer ${token}`
 }

 return req

})

// An expired or invalid token logs the user out; the auth guard then sends them to /login.
API.interceptors.response.use(
 (res) => res,
 (error) => {
  const isAuthRequest = error.config?.url?.startsWith("/auth/")
  if (error.response?.status === 401 && !isAuthRequest) {
   clearAuth()
   // The page is about to close, so leave its request waiting instead of reporting an error
   return new Promise(() => {})
  }
  return Promise.reject(error)
 }
)

export default API
