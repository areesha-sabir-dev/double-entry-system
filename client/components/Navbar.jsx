"use client";

import { useContext } from "react";
import Link from "next/link";
import { AuthContext } from "../context/AuthContext";
import { useSidebar } from "../context/SidebarContext";

export default function Navbar() {
  const { user } = useContext(AuthContext);
  const { setOpen } = useSidebar();
  const name = user?.name || "User";
  const initials = name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="h-16 px-4 sm:px-8 flex items-center justify-between border-b border-slate-200 bg-surface/90 backdrop-blur-md sticky top-0 z-30 shrink-0">
      <div className="flex items-center gap-3">
        {/* Menu button, only on small screens */}
        <button onClick={() => setOpen(true)} className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-inset" aria-label="Open menu">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <span className="lg:hidden font-bold text-ink">Double Entry <span className="text-ink">System</span></span>
      </div>

      <div className="flex items-center gap-3 sm:gap-6">
        <button className="text-slate-600 hover:text-ink transition">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
        </button>
        <Link href="/profile" title="My Profile" className="flex items-center gap-3 pl-3 sm:pl-6 border-l border-slate-200 rounded-lg hover:opacity-80 transition">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-ink">{name}</p>
            <p className="text-[10px] text-slate-600">{user?.email || ""}</p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-inset border border-charcoal-100 flex items-center justify-center">
            <span className="text-xs font-black text-ink">{initials}</span>
          </div>
        </Link>
      </div>
    </header>
  );
}
