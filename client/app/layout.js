import "./globals.css"
import { AuthProvider } from "../context/AuthContext"
import { SidebarProvider } from "../context/SidebarContext"
import { Toaster } from "react-hot-toast"

export const metadata = {
 title: "Double Entry System",
 description: "Double-entry accounting and restaurant point of sale",
}

export default function RootLayout({ children }) {

 return (
  <html lang="en">
   <body>

    <AuthProvider>

      <SidebarProvider>{children}</SidebarProvider>

    </AuthProvider>

    <Toaster position="top-right" toastOptions={{ style: { background: "#E9E1F4", color: "#2E1A47", border: "1px solid #C7B7E2" } }} />

   </body>
  </html>
 )
}


