
"use client"
import { useState } from "react"
import API from "@/services/api"

export default function AccountForm(){

 const [name,setName] = useState("")
 const [type,setType] = useState("Asset")

 const handleSubmit = async(e)=>{
  e.preventDefault()

  await API.post("/accounts",{
   name,
   type
  })



  setName("")
 }



 return(

 <form onSubmit={handleSubmit} className="flex gap-4">

  <input
   type="text"
   placeholder="Account Name"
   value={name}
   onChange={(e)=>setName(e.target.value)}
   className="bg-black text-ink border border-slate-300 px-4 py-2 rounded-lg"
  />

  <select
   value={type}
   onChange={(e)=>setType(e.target.value)}
   className="bg-black text-ink border border-slate-300 px-4 py-2 rounded-lg"
  >
   <option>Asset</option>
   <option>Liability</option>
   <option>Equity</option>
   <option>Revenue</option>
   <option>Expense</option>
  </select>

  <button className="bg-gradient-to-r from-sage-600 to-charcoal-600 px-6 py-2 rounded-lg">
   Create
  </button>

 </form>

 )

}