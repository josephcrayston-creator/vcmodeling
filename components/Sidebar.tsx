"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Briefcase, Settings, Mic, CheckSquare, ChevronUp, Users, Newspaper, ClipboardList, FileText } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTeamMember } from "@/lib/TeamMemberContext"

const navigation = [
  { name: "Pipeline", href: "/pipeline", icon: LayoutDashboard },
  { name: "Media Hub", href: "/podcast", icon: Mic },
  { name: "Portfolio", href: "/portfolio", icon: Briefcase },
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
  { name: "Teams", href: "/teams", icon: Users },
  { name: "News", href: "/news", icon: Newspaper },
  { name: "Meetings & Prep", href: "/meetings", icon: FileText },
  { name: "Company Calendar", href: "/ea", icon: ClipboardList },
  { name: "Settings", href: "/settings", icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()
  const { currentUser, members, switchUser } = useTeamMember()
  const [showSwitcher, setShowSwitcher] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const switcherRef = useRef<HTMLDivElement>(null)

  // Fetch unread notification count
  useEffect(() => {
    if (!currentUser) return
    const fetchCount = () => {
      fetch(`/api/notifications?userId=${currentUser.id}`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setUnreadCount(data.filter((n: { read: boolean }) => !n.read).length)
          }
        })
        .catch(() => {})
    }
    fetchCount()
    const interval = setInterval(fetchCount, 10000)
    return () => clearInterval(interval)
  }, [currentUser])

  // Close switcher on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setShowSwitcher(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-[#E4E7EC] bg-white">
      <div className="flex h-16 items-center gap-3 px-6 border-b border-[#E4E7EC]">
        <Image src="/20vc-logo.svg" alt="20VC" width={80} height={28} className="h-7 w-auto" />
        <span className="text-[10px] font-semibold text-[#717e92] uppercase tracking-[0.2em]">Pipeline</span>
      </div>

      <nav className="mt-6 px-3 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-black text-white"
                  : "text-[#4c4c4c] hover:bg-[#F3F3F3] hover:text-black"
              )}
            >
              <item.icon className={cn("h-4 w-4", isActive ? "text-white" : "text-[#717e92]")} />
              <span className="flex-1">{item.name}</span>
              {item.name === "Tasks" && unreadCount > 0 && (
                <span className={cn(
                  "flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                  isActive ? "bg-white text-black" : "bg-red-500 text-white"
                )}>
                  {unreadCount}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Team Member Switcher */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-[#E4E7EC]" ref={switcherRef}>
        {showSwitcher && (
          <div className="absolute bottom-full left-0 right-0 mb-1 mx-4 bg-white border border-[#E4E7EC] rounded-xl shadow-lg overflow-hidden">
            <div className="px-3 py-2 border-b border-[#E4E7EC]">
              <p className="text-[10px] font-semibold text-[#717e92] uppercase tracking-wider">Switch Account</p>
            </div>
            <div className="max-h-[280px] overflow-y-auto py-1">
              {members.map((member) => (
                <button
                  key={member.id}
                  onClick={() => {
                    switchUser(member)
                    setShowSwitcher(false)
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[#F3F3F3] transition-colors",
                    currentUser?.id === member.id && "bg-[#F3F3F3]"
                  )}
                >
                  <div className="h-7 w-7 rounded-full bg-black flex items-center justify-center flex-shrink-0">
                    <span className="text-[10px] font-bold text-white">{member.initials}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-black truncate">{member.name}</p>
                    <p className="text-[11px] text-[#717e92] truncate">{member.email}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => setShowSwitcher(!showSwitcher)}
          className="w-full flex items-center gap-3 rounded-lg bg-[#F3F3F3] px-3 py-2.5 hover:bg-[#E4E7EC] transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-black flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-white">{currentUser?.initials || "..."}</span>
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-sm font-medium text-black truncate">{currentUser?.name || "Loading..."}</p>
            <p className="text-xs text-[#717e92] truncate">{currentUser?.email || ""}</p>
          </div>
          <ChevronUp className={cn("h-4 w-4 text-[#717e92] transition-transform", showSwitcher ? "" : "rotate-180")} />
        </button>
      </div>
    </aside>
  )
}
