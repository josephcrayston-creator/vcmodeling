"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import {
  X, ExternalLink, Mail, User, Calendar, Briefcase,
  Save, MessageSquare, Trash2, Mic, CheckSquare, Plus, Users, Pencil, Check
} from "lucide-react"
import { getLogoUrl, PODCAST_OPTIONS } from "@/lib/utils"
import { useTeamMember } from "@/lib/TeamMemberContext"
import type { GuestData } from "./GuestCard"

interface GuestDrawerProps {
  guest: GuestData | null
  open: boolean
  onClose: () => void
  onUpdate: (id: string, data: Partial<GuestData>) => void
  onDelete: (id: string) => void
}

export default function GuestDrawer({
  guest, open, onClose, onUpdate, onDelete,
}: GuestDrawerProps) {
  const [notes, setNotes] = useState(guest?.notes || "")
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editData, setEditData] = useState({
    name: "", title: "", company: "", website: "", email: "", topic: "", podcast: "20VC",
  })
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskTitle, setTaskTitle] = useState("")
  const [taskAssignee, setTaskAssignee] = useState("")
  const [taskDueDate, setTaskDueDate] = useState("")
  const { currentUser, members } = useTeamMember()

  useEffect(() => {
    if (guest) {
      setNotes(guest.notes || "")
      setEditData({
        name: guest.name || "",
        title: guest.title || "",
        company: guest.company || "",
        website: guest.website || "",
        email: guest.email || "",
        topic: guest.topic || "",
        podcast: guest.podcast || "20VC",
      })
      setEditing(false)
    }
  }, [guest])

  if (!guest) return null

  const handleSaveNotes = async () => {
    setSaving(true)
    await onUpdate(guest.id, { notes })
    setSaving(false)
  }

  const handleSaveEdit = async () => {
    setSaving(true)
    const domain = editData.website
      ? editData.website.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
      : null
    await onUpdate(guest.id, {
      name: editData.name.trim() || guest.name,
      title: editData.title || null,
      company: editData.company || null,
      website: editData.website || null,
      domain,
      email: editData.email || null,
      topic: editData.topic || null,
      podcast: editData.podcast,
    })
    setSaving(false)
    setEditing(false)
  }

  const handleCreateTask = async () => {
    if (!taskTitle.trim() || !taskAssignee || !currentUser) return
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          assignedToId: taskAssignee,
          createdById: currentUser.id,
          type: "PODCAST",
          relatedId: guest.id,
          dueDate: taskDueDate || null,
        }),
      })
      setTaskTitle("")
      setTaskAssignee("")
      setTaskDueDate("")
      setShowTaskForm(false)
    } catch (err) {
      console.error("Failed to create task:", err)
    }
  }

  const inputClass = "w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"

  return (
    <>
      <div
        className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      <div
        className={`fixed right-0 top-0 z-50 h-screen w-full max-w-lg border-l border-[#E4E7EC] bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E4E7EC] p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-[#F3F3F3] overflow-hidden flex items-center justify-center">
                {guest.domain ? (
                  <img
                    src={getLogoUrl(guest.domain)}
                    alt={guest.name}
                    className="h-12 w-12 object-contain"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      target.style.display = "none"
                      target.parentElement!.innerHTML = `<span class="text-lg font-bold text-black">${guest.name.charAt(0)}</span>`
                    }}
                  />
                ) : (
                  <span className="text-lg font-bold text-black">
                    {guest.name.charAt(0)}
                  </span>
                )}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-black">{guest.name}</h2>
                {(guest.title || guest.company) && (
                  <p className="text-sm text-[#717e92]">
                    {[guest.title, guest.company].filter(Boolean).join(" at ")}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (editing) {
                    handleSaveEdit()
                  } else {
                    setEditing(true)
                  }
                }}
                className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                title={editing ? "Save" : "Edit"}
              >
                {editing ? <Check className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
              </button>
              <button
                onClick={onClose}
                className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {editing ? (
              /* ── EDIT MODE ── */
              <>
                {/* Name & Podcast */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Guest Info</h3>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Name</label>
                    <input type="text" value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} placeholder="Guest name" className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Podcast</label>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {PODCAST_OPTIONS.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setEditData({ ...editData, podcast: p.value })}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            editData.podcast === p.value
                              ? "bg-black text-white"
                              : "bg-[#F3F3F3] text-[#717e92] hover:bg-[#E4E7EC]"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Title & Company */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Role</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Title</label>
                      <input type="text" value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })} placeholder="e.g. CEO" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Company</label>
                      <input type="text" value={editData.company} onChange={(e) => setEditData({ ...editData, company: e.target.value })} placeholder="e.g. a16z" className={inputClass} />
                    </div>
                  </div>
                </div>

                {/* Contact */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Contact</h3>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Email</label>
                    <input type="email" value={editData.email} onChange={(e) => setEditData({ ...editData, email: e.target.value })} placeholder="email@example.com" className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Website</label>
                    <input type="text" value={editData.website} onChange={(e) => setEditData({ ...editData, website: e.target.value })} placeholder="e.g. example.com" className={inputClass} />
                  </div>
                </div>

                {/* Topic */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Episode Topic</h3>
                  <textarea
                    value={editData.topic}
                    onChange={(e) => setEditData({ ...editData, topic: e.target.value })}
                    placeholder="What would you discuss with this guest?"
                    className={`${inputClass} resize-none h-24`}
                  />
                </div>

                {/* Save / Cancel */}
                <div className="flex gap-3">
                  <button
                    onClick={() => setEditing(false)}
                    className="flex-1 rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={saving}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </>
            ) : (
              /* ── VIEW MODE ── */
              <>
                {guest.topic && (
                  <div className="glass rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="h-4 w-4 text-black" />
                      <h3 className="text-sm font-medium text-black">Episode Topic</h3>
                    </div>
                    <p className="text-sm text-[#717e92] leading-relaxed">{guest.topic}</p>
                  </div>
                )}

                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium text-black mb-3">Details</h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-[#717e92]">
                      <Mic className="h-3.5 w-3.5 text-[#717e92]" />
                      {guest.podcast}
                    </div>
                    {guest.company && (
                      <div className="flex items-center gap-2 text-sm text-[#717e92]">
                        <Briefcase className="h-3.5 w-3.5 text-[#717e92]" />
                        {guest.company}
                      </div>
                    )}
                    {guest.title && (
                      <div className="flex items-center gap-2 text-sm text-[#717e92]">
                        <User className="h-3.5 w-3.5 text-[#717e92]" />
                        {guest.title}
                      </div>
                    )}
                    {guest.email && (
                      <div className="flex items-center gap-2 text-sm text-[#717e92]">
                        <Mail className="h-3.5 w-3.5 text-[#717e92]" />
                        {guest.email}
                      </div>
                    )}
                    {guest.website && (
                      <a
                        href={guest.website.startsWith("http") ? guest.website : `https://${guest.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-black hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#717e92]" />
                        {guest.domain || guest.website}
                      </a>
                    )}
                    <div className="flex items-center gap-2 text-sm text-[#717e92]">
                      <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                      Added {format(new Date(guest.createdAt), "MMM d, yyyy")}
                    </div>
                  </div>
                </div>

                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium text-black mb-3">Notes</h3>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add notes about this guest..."
                    className="w-full h-32 bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 resize-none"
                  />
                  <button
                    onClick={handleSaveNotes}
                    disabled={saving}
                    className="mt-2 flex items-center gap-2 rounded-lg bg-black/5 px-3 py-1.5 text-xs font-medium text-black hover:bg-black/10 transition-colors disabled:opacity-50"
                  >
                    <Save className="h-3 w-3" />
                    {saving ? "Saving..." : "Save Notes"}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Bottom actions - hidden during edit */}
          {!editing && (
            <div className="border-t border-[#E4E7EC] p-6 space-y-3">
              {!showTaskForm ? (
                <button
                  onClick={() => setShowTaskForm(true)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-[#F3F3F3] transition-colors w-full"
                >
                  <Plus className="h-4 w-4" />
                  Assign Task for This Guest
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckSquare className="h-4 w-4 text-[#717e92]" />
                      <h3 className="text-sm font-semibold text-black">New Task</h3>
                    </div>
                    <button onClick={() => setShowTaskForm(false)} className="text-[#717e92] hover:text-black">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder={`e.g. Prep questions for ${guest.name}`}
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="flex items-center gap-1 text-xs text-[#717e92] mb-1">
                        <Users className="h-3 w-3" /> Assign to
                      </label>
                      <select
                        value={taskAssignee}
                        onChange={(e) => setTaskAssignee(e.target.value)}
                        className="w-full rounded-lg bg-white border border-[#E4E7EC] px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                      >
                        <option value="">Select...</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="flex items-center gap-1 text-xs text-[#717e92] mb-1">
                        <Calendar className="h-3 w-3" /> Due date
                      </label>
                      <input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        className="w-full rounded-lg bg-white border border-[#E4E7EC] px-2 py-1.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                      />
                    </div>
                  </div>
                  <button
                    onClick={handleCreateTask}
                    disabled={!taskTitle.trim() || !taskAssignee}
                    className="w-full rounded-lg bg-black px-3 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40"
                  >
                    Assign Task
                  </button>
                </div>
              )}

              <button
                onClick={() => onDelete(guest.id)}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:text-red-600 hover:border-red-200 transition-colors w-full"
              >
                <Trash2 className="h-4 w-4" />
                Remove Guest
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
