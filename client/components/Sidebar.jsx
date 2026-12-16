"use client";

import { useContext, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthContext } from "../context/AuthContext";
import { useSidebar } from "../context/SidebarContext";

const MENU_SCROLL_KEY = "sidebar-scroll";

export default function Sidebar() {
  const pathname = usePathname();
  const { logout, user } = useContext(AuthContext);
  const { open, setOpen } = useSidebar();
  const close = () => setOpen(false);

  // Every page renders its own Sidebar, so the menu would jump back to the top on each
  // click. Keep its scroll position for this tab, and make sure the open page's link shows.
  const navRef = useRef(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    nav.scrollTop = Number(sessionStorage.getItem(MENU_SCROLL_KEY)) || 0;
    const active = nav.querySelector('[aria-current="page"]');
    if (active) {
      const top = active.offsetTop; // the nav is `relative`, so this is measured from its top
      if (top < nav.scrollTop) nav.scrollTop = top;
      else if (top + active.offsetHeight > nav.scrollTop + nav.clientHeight) nav.scrollTop = top + active.offsetHeight - nav.clientHeight;
    }
  }, [pathname]);
  const saveScroll = (e) => sessionStorage.setItem(MENU_SCROLL_KEY, String(e.currentTarget.scrollTop));

  // Pages in the order the work happens. Within a section a line joins the steps,
  // so you can follow an order from the till to the kitchen, the rider and the bill.
  const icons = {
    dashboard: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h3",
    products: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
    pos: "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z",
    tables: "M4 6h16M4 12h16M4 18h16",
    kitchen: "M13 10V3L4 14h7v7l9-11h-7z",
    delivery: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
    invoices: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    transactions: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
    accounts: "M12 8c-3.866 0-7 1.79-7 4v4h14v-4c0-2.21-3.134-4-7-4zm0-2a4 4 0 110-8 4 4 0 010 8z",
    reports: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    users: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
  };
  const menuSections = [
    { items: [{ name: "Dashboard", path: "/dashboard", icon: icons.dashboard }] },
    {
      title: "Restaurant",
      items: [
        { name: "Products", path: "/products", icon: icons.products },
        { name: "POS", path: "/restaurant/pos", icon: icons.pos },
        { name: "Tables", path: "/restaurant/tables", icon: icons.tables },
        { name: "Order Preparation", path: "/restaurant/kitchen", icon: icons.kitchen },
        { name: "Delivery", path: "/restaurant/delivery", icon: icons.delivery },
        { name: "Invoices", path: "/invoices", icon: icons.invoices },
      ],
    },
    {
      title: "Accounting",
      items: [
        { name: "Transactions", path: "/transactions", icon: icons.transactions },
        { name: "Accounts", path: "/accounts", icon: icons.accounts },
        { name: "Reports", path: "/reports", icon: icons.reports },
      ],
    },
    // Only the owner manages who can log in
    ...(user?.role === "owner"
      ? [{ title: "Admin", items: [{ name: "Users", path: "/users", icon: icons.users }] }]
      : []),
  ];

  return (
    <>
    {/* Dark backdrop behind the menu on small screens; tap it to close */}
    {open && <div className="fixed inset-0 z-40 bg-lilac-900/40 lg:hidden" onClick={close} aria-hidden="true" />}

    {/* Slide-in drawer on phones/tablets, fixed column on large screens */}
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-sidebar border-r border-sidebar-border text-sidebar-text flex flex-col h-screen transition-transform duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${open ? "translate-x-0 shadow-2xl" : "-translate-x-full"}`}>
      <div className="px-6 py-3 shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-plum-600 rounded-xl flex items-center justify-center">
            <span className="text-lg font-black text-white">DE</span>
          </div>
          <span className="text-lg font-bold tracking-tight text-white leading-tight">Double Entry <span className="text-sidebar-muted">System</span></span>
        </div>
        <button onClick={close} className="lg:hidden p-2 -mr-2 rounded-lg text-sidebar-muted hover:bg-sidebar-hover hover:text-white" aria-label="Close menu">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      {/* min-h-0 lets the menu shrink below its content height so it can scroll */}
      <nav ref={navRef} onScroll={saveScroll} className="flex-1 min-h-0 overflow-y-auto relative px-3 pb-2 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.18)_transparent]">
        {menuSections.map((section, index) => (
          <div key={section.title || "main"} className={index > 0 ? "mt-1.5 pt-1.5 border-t border-sidebar-border" : ""}>
            {section.title && (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-sidebar-muted">{section.title}</p>
            )}
            <ul className="relative space-y-0.5">
              {/* The flow line, through the middle of the icons, from the first step to the last */}
              {section.items.length > 1 && (
                <span aria-hidden="true" className="absolute left-[25px] top-[17px] bottom-[17px] w-0.5 rounded-full bg-sidebar-muted/35" />
              )}
              {section.items.map((item) => {
                const isActive = pathname === item.path;
                return (
                  <li key={item.path} className="relative">
                    <Link
                      href={item.path}
                      onClick={close}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-[3px] rounded-xl transition-all duration-200 group ${
                        isActive
                          ? "bg-sidebar-active text-white shadow-sm"
                          : "text-sidebar-text hover:bg-sidebar-hover hover:text-white"
                      }`}
                    >
                      {/* A round badge sits on the line, like a stop on a route */}
                      <span className={`relative w-7 h-7 shrink-0 rounded-full flex items-center justify-center border ${
                        isActive ? "bg-plum-600 border-plum-300" : "bg-sidebar border-sidebar-muted/40 group-hover:border-sidebar-muted"
                      }`}>
                        <svg className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-sidebar-muted group-hover:text-white"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={item.icon} />
                        </svg>
                      </span>
                      <span className="font-medium text-[15px]">{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Log out and the online status share one short row, so the menu above has room */}
      <div className="px-3 py-1.5 mt-auto shrink-0 border-t border-sidebar-border flex items-center justify-between gap-2">
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-sidebar-text hover:bg-mauve-500/15 hover:text-mauve-300 transition-all duration-200"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span className="font-medium">Log out</span>
        </button>
        <span className="flex items-center gap-2 pr-2 text-xs text-sidebar-muted font-medium" title="System online">
          <span className="h-2 w-2 bg-sage-400 rounded-full animate-pulse" aria-hidden="true"></span>
          Online
        </span>
      </div>
    </aside>
    </>
  );
}