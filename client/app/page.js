"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

// Only rendered for logged-in users (the auth guard sends everyone else to /login)
export default function Home(){

 const router = useRouter()

 useEffect(()=>{

  router.replace("/dashboard")

 },[router])

 return null
}
