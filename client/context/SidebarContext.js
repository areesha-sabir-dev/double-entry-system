"use client";

import { createContext, useContext, useState } from "react";

// Lets the Navbar's menu button open the Sidebar on small screens
const SidebarContext = createContext({ open: false, setOpen: () => {} });

export function SidebarProvider({ children }) {
  const [open, setOpen] = useState(false);
  return <SidebarContext.Provider value={{ open, setOpen }}>{children}</SidebarContext.Provider>;
}

export const useSidebar = () => useContext(SidebarContext);
