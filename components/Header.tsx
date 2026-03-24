"use client"

import { usePathname } from "next/navigation"
import { Bell, RefreshCw } from "lucide-react"

const pageTitles: Record<string, string> = {
  "/pipeline": "Deal Pipeline",
  "/podcast": "Media Hub",
  "/portfolio": "Portfolio",
  "/tasks": "Tasks",
  "/teams": "Teams",
  "/news": "News",
  "/settings": "Settings",
  "/ea": "Company Calendar",
  "/meetings": "Meetings & Prep",
}

export default function Header() {
  const pathname = usePathname()
  const title = pageTitles[pathname] || "20VC"

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E4E7EC] bg-white/80 backdrop-blur-xl px-8">
      <h1 className="text-lg font-black tracking-tight text-black uppercase">{title}</h1>
      <div className="flex items-center gap-2">
        <button className="flex h-9 w-9 items-center justify-center rounded-lg text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors">
          <RefreshCw className="h-4 w-4" />
        </button>
        <button className="flex h-9 w-9 items-center justify-center rounded-lg text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors">
          <Bell className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
