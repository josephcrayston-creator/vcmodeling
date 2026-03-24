"use client"

import { useState, useEffect, useRef } from "react"
import { Users, Mail, Pencil, Check, X, Plus, MessageSquare, Send } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTeamMember } from "@/lib/TeamMemberContext"

interface TeamMember {
  id: string
  name: string
  email: string
  initials: string
  role: string | null
  team: string
}

interface TeamMessage {
  id: string
  team: string
  authorId: string
  authorName: string
  authorInitials: string
  content: string
  createdAt: string
}

const TEAMS = ["Investment Team", "Media", "Business of Sport", "Project Europe"]

const TEAM_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  "Investment Team": { bg: "bg-black/5", text: "text-black", dot: "bg-black" },
  Media: { bg: "bg-blue-500/10", text: "text-blue-700", dot: "bg-blue-500" },
  "Business of Sport": { bg: "bg-emerald-500/10", text: "text-emerald-700", dot: "bg-emerald-500" },
  "Project Europe": { bg: "bg-purple-500/10", text: "text-purple-700", dot: "bg-purple-500" },
}

function getTeamColor(team: string) {
  return TEAM_COLORS[team] || { bg: "bg-[#F3F3F3]", text: "text-[#717e92]", dot: "bg-[#717e92]" }
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return "just now"
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

export default function TeamsPage() {
  const { currentUser } = useTeamMember()
  const [tab, setTab] = useState<"members" | "chat">("members")
  const [members, setMembers] = useState<TeamMember[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTeam, setEditTeam] = useState("")
  const [editRole, setEditRole] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [newName, setNewName] = useState("")
  const [newEmail, setNewEmail] = useState("")
  const [newTeam, setNewTeam] = useState("Investment Team")
  const [newRole, setNewRole] = useState("")

  // Chat state
  const [messages, setMessages] = useState<TeamMessage[]>([])
  const [chatInput, setChatInput] = useState("")
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const matchedMember = members.find((m) => m.id === currentUser?.id)
  const userTeam = matchedMember?.team || null

  useEffect(() => {
    fetch("/api/team-members")
      .then((r) => r.json())
      .then(setMembers)
      .catch(console.error)
  }, [])

  // Fetch messages when on chat tab
  useEffect(() => {
    if (tab !== "chat" || !userTeam) return
    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/team-messages?team=${encodeURIComponent(userTeam)}`)
        if (res.ok) setMessages(await res.json())
      } catch { /* ignore */ }
    }
    fetchMessages()
    const interval = setInterval(fetchMessages, 5000)
    return () => clearInterval(interval)
  }, [tab, userTeam])

  useEffect(() => {
    if (tab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages, tab])

  const sendMessage = async () => {
    if (!chatInput.trim() || !currentUser || !userTeam || sending) return
    setSending(true)
    try {
      const res = await fetch("/api/team-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team: userTeam,
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorInitials: currentUser.initials,
          content: chatInput.trim(),
        }),
      })
      if (res.ok) {
        const msg = await res.json()
        setMessages((prev) => [...prev, msg])
        setChatInput("")
      }
    } catch { /* ignore */ }
    setSending(false)
  }

  const startEdit = (member: TeamMember) => {
    setEditingId(member.id)
    setEditTeam(member.team)
    setEditRole(member.role || "")
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditTeam("")
    setEditRole("")
  }

  const saveEdit = async (id: string) => {
    try {
      const res = await fetch("/api/team-members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, team: editTeam, role: editRole }),
      })
      if (res.ok) {
        const updated = await res.json()
        setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...updated } : m)))
      }
    } catch (err) {
      console.error("Failed to update:", err)
    }
    setEditingId(null)
  }

  const addMember = async () => {
    if (!newName.trim() || !newEmail.trim()) return
    try {
      const res = await fetch("/api/team-members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, email: newEmail, team: newTeam, role: newRole }),
      })
      if (res.ok) {
        const member = await res.json()
        setMembers((prev) => [...prev, member].sort((a, b) => a.name.localeCompare(b.name)))
      }
    } catch (err) {
      console.error("Failed to add member:", err)
    }
    setShowAddModal(false)
    setNewName("")
    setNewEmail("")
    setNewTeam("Investment Team")
    setNewRole("")
  }

  // Group members by team
  const teamGroups: Record<string, TeamMember[]> = {}
  for (const team of TEAMS) {
    teamGroups[team] = members.filter((m) => m.team === team)
  }
  const knownTeams = new Set(TEAMS)
  for (const member of members) {
    if (!knownTeams.has(member.team)) {
      if (!teamGroups[member.team]) teamGroups[member.team] = []
      teamGroups[member.team].push(member)
    }
  }

  const allTeams = Object.keys(teamGroups).filter((t) => teamGroups[t].length > 0)

  return (
    <div>
      {/* Tabs */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-1 bg-[#F3F3F3] rounded-lg p-1">
          <button
            onClick={() => setTab("members")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              tab === "members" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
            )}
          >
            <Users className="h-4 w-4" />
            Members
          </button>
          <button
            onClick={() => setTab("chat")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              tab === "chat" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
            )}
          >
            <MessageSquare className="h-4 w-4" />
            Team Chat
            {userTeam && (
              <span className="text-[10px] text-[#717e92] font-normal">({userTeam})</span>
            )}
          </button>
        </div>
        {tab === "members" && (
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/80 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Member
          </button>
        )}
      </div>

      {/* ─── MEMBERS TAB ─── */}
      {tab === "members" && (
        <>
          {/* Add Member Modal */}
          {showAddModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="bg-white rounded-xl border border-[#E4E7EC] shadow-xl w-full max-w-md p-6">
                <h2 className="text-lg font-bold text-black mb-4">Add Team Member</h2>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Name</label>
                    <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" className="w-full border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Email</label>
                    <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="email@20vc.com" className="w-full border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Team</label>
                    <select value={newTeam} onChange={(e) => setNewTeam(e.target.value)} className="w-full border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30">
                      {TEAMS.map((t) => (<option key={t} value={t}>{t}</option>))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Role</label>
                    <input type="text" value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder="e.g. Partner, Analyst" className="w-full border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30" />
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  <button onClick={() => { setShowAddModal(false); setNewName(""); setNewEmail(""); setNewTeam("Investment Team"); setNewRole("") }} className="px-4 py-2 text-sm font-medium text-[#717e92] hover:text-black transition-colors">Cancel</button>
                  <button onClick={addMember} disabled={!newName.trim() || !newEmail.trim()} className="px-4 py-2 rounded-lg bg-black text-sm font-medium text-white hover:bg-black/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">Add Member</button>
                </div>
              </div>
            </div>
          )}

          {/* Team summary cards */}
          <div className="grid grid-cols-4 gap-4 mb-8">
            {TEAMS.map((team) => {
              const color = getTeamColor(team)
              const count = teamGroups[team]?.length || 0
              return (
                <div key={team} className="border border-[#E4E7EC] rounded-xl bg-white p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className={cn("h-3 w-3 rounded-full", color.dot)} />
                    <h3 className="text-sm font-bold text-black uppercase tracking-wide">{team}</h3>
                  </div>
                  <p className="text-2xl font-black text-black">{count}</p>
                  <p className="text-xs text-[#717e92] mt-0.5">member{count !== 1 ? "s" : ""}</p>
                </div>
              )
            })}
          </div>

          {/* Team sections */}
          {allTeams.map((team) => {
            const color = getTeamColor(team)
            const teamMembers = teamGroups[team]
            return (
              <div key={team} className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className={cn("h-2.5 w-2.5 rounded-full", color.dot)} />
                  <h2 className="text-sm font-bold text-black uppercase tracking-wide">{team}</h2>
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">{teamMembers.length}</span>
                </div>
                <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
                  {teamMembers.map((member) => (
                    <div key={member.id} className="flex items-center gap-4 px-5 py-4 border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] transition-colors">
                      <div className="h-10 w-10 rounded-full bg-black flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-white">{member.initials}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-black">{member.name}</p>
                        {editingId === member.id ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input type="text" value={editRole} onChange={(e) => setEditRole(e.target.value)} placeholder="Role" className="text-xs bg-white border border-[#E4E7EC] rounded-lg px-2 py-1 text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 w-36" />
                            <select value={editTeam} onChange={(e) => setEditTeam(e.target.value)} className="text-xs bg-white border border-[#E4E7EC] rounded-lg px-2 py-1 text-black focus:outline-none focus:ring-1 focus:ring-black/30">
                              {TEAMS.map((t) => (<option key={t} value={t}>{t}</option>))}
                            </select>
                            <button onClick={() => saveEdit(member.id)} className="text-emerald-600 hover:text-emerald-700 transition-colors"><Check className="h-3.5 w-3.5" /></button>
                            <button onClick={cancelEdit} className="text-[#717e92] hover:text-black transition-colors"><X className="h-3.5 w-3.5" /></button>
                          </div>
                        ) : (
                          <p className="text-xs text-[#717e92]">{member.role || "No role set"}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#717e92] flex-shrink-0">
                        <Mail className="h-3 w-3" />
                        {member.email}
                      </div>
                      <span className={cn("text-[10px] font-semibold px-2.5 py-1 rounded-full flex-shrink-0", color.bg, color.text)}>{member.team}</span>
                      {editingId !== member.id && (
                        <button onClick={() => startEdit(member)} className="text-[#717e92] hover:text-black transition-colors flex-shrink-0"><Pencil className="h-3.5 w-3.5" /></button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          {members.length === 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
              <Users className="h-8 w-8 text-[#717e92] mb-3" />
              <p className="text-sm text-[#717e92]">No team members yet</p>
            </div>
          )}
        </>
      )}

      {/* ─── CHAT TAB ─── */}
      {tab === "chat" && (
        <>
          {!userTeam ? (
            <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
              <MessageSquare className="h-8 w-8 text-[#717e92] mb-3" />
              <p className="text-sm text-[#717e92]">You are not assigned to a team yet.</p>
            </div>
          ) : (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
              {/* Chat header */}
              <div className="flex items-center gap-3 px-6 py-4 border-b border-[#E4E7EC]">
                <div className={cn("h-3 w-3 rounded-full", getTeamColor(userTeam).dot)} />
                <h2 className="text-sm font-bold text-black">{userTeam}</h2>
                <span className="text-xs text-[#717e92]">
                  {members.filter((m) => m.team === userTeam).length} members
                </span>
              </div>

              {/* Messages */}
              <div className="h-[500px] overflow-y-auto px-6 py-5 space-y-4">
                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <MessageSquare className="h-10 w-10 text-[#E4E7EC] mb-3" />
                    <p className="text-sm text-[#717e92]">No messages yet. Start a conversation with your team!</p>
                  </div>
                )}
                {messages.map((msg) => {
                  const isMe = currentUser?.id === msg.authorId
                  return (
                    <div key={msg.id} className={cn("flex gap-3", isMe && "flex-row-reverse")}>
                      <div className={cn(
                        "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0",
                        isMe ? "bg-black" : "bg-[#E4E7EC]"
                      )}>
                        <span className={cn("text-[10px] font-bold", isMe ? "text-white" : "text-[#717e92]")}>
                          {msg.authorInitials}
                        </span>
                      </div>
                      <div className={cn("max-w-[65%]", isMe && "text-right")}>
                        <div className="flex items-center gap-2 mb-0.5" style={{ justifyContent: isMe ? "flex-end" : "flex-start" }}>
                          <span className="text-xs font-semibold text-black">{msg.authorName}</span>
                          <span className="text-[10px] text-[#717e92]">{formatTime(msg.createdAt)}</span>
                        </div>
                        <div className={cn(
                          "inline-block rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                          isMe
                            ? "bg-black text-white rounded-tr-sm"
                            : "bg-[#F3F3F3] text-black rounded-tl-sm"
                        )}>
                          {msg.content}
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="border-t border-[#E4E7EC] px-6 py-4 flex items-center gap-3">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder="Type a message..."
                  className="flex-1 border border-[#E4E7EC] rounded-xl px-4 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                />
                <button
                  onClick={sendMessage}
                  disabled={!chatInput.trim() || sending}
                  className="flex items-center justify-center h-10 w-10 rounded-xl bg-black text-white hover:bg-black/80 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
