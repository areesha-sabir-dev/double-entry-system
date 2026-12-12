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

    <Toaster position="top-right" toastOptions={{ style: { background: "#E2E8F0", color: "#2F3437", border: "1px solid #B8C4D4" } }} />

   </body>
  </html>
 )
}


