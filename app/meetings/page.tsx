"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  Calendar, Plus, RefreshCw, FileText, Trash2, Upload,
  Clock, MapPin, Building2, User, ChevronRight, X, Link2, CheckCircle2
} from "lucide-react"
import { format, isToday, isTomorrow, isPast, isFuture } from "date-fns"
import { useTeamMember } from "@/lib/TeamMemberContext"
import { cn } from "@/lib/utils"

interface Meeting {
  id: string
  title: string
  personName: string
  personTitle: string | null
  personCompany: string | null
  personLinkedIn: string | null
  attendees: string | null
  date: string
  time: string | null
  location: string | null
  source: string
  prepBrief: string | null
  prepGeneratedAt: string | null
  createdById: string | null
  createdBy: { name: string; initials: string } | null
  createdAt: string
}

export default function MeetingsPage() {
  const { currentUser } = useTeamMember()
  const router = useRouter()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [generatingPrep, setGeneratingPrep] = useState<string | null>(null)
  const [filter, setFilter] = useState<"upcoming" | "past" | "all">("upcoming")
  const [syncing, setSyncing] = useState(false)
  const [savedCalendarUrl, setSavedCalendarUrl] = useState<string | null>(null)

  // Load saved calendar URL
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.calendarUrl) setSavedCalendarUrl(data.calendarUrl)
      })
      .catch(() => {})
  }, [])

  const syncCalendar = async () => {
    if (!savedCalendarUrl) return
    setSyncing(true)
    try {
      const res = await fetch("/api/meetings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarUrl: savedCalendarUrl, createdById: currentUser?.id }),
      })
      if (res.ok) fetchMeetings()
    } catch (err) {
      console.error("Sync failed:", err)
    } finally {
      setSyncing(false)
    }
  }

  const fetchMeetings = () => {
    fetch("/api/meetings")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setMeetings(data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchMeetings() }, [])

  // Parse date as local (the stored UTC midnight date represents a calendar date, not a moment)
  const toLocalDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  }

  const filteredMeetings = meetings.filter((m) => {
    const date = toLocalDate(m.date)
    if (filter === "upcoming") return isFuture(date) || isToday(date)
    if (filter === "past") return isPast(date) && !isToday(date)
    return true
  })

  const todayMeetings = filteredMeetings.filter((m) => isToday(toLocalDate(m.date)))
  const tomorrowMeetings = filteredMeetings.filter((m) => isTomorrow(toLocalDate(m.date)))
  const otherMeetings = filteredMeetings.filter((m) => !isToday(toLocalDate(m.date)) && !isTomorrow(toLocalDate(m.date)))

  const generatePrep = async (meetingId: string) => {
    setGeneratingPrep(meetingId)
    try {
      const res = await fetch(`/api/meetings/${meetingId}/prep`, { method: "POST" })
      if (res.ok) {
        const updated = await res.json()
        setMeetings((prev) => prev.map((m) => (m.id === meetingId ? updated : m)))
      }
    } catch (err) {
      console.error("Failed to generate prep:", err)
    } finally {
      setGeneratingPrep(null)
    }
  }

  const deleteMeeting = async (id: string) => {
    try {
      await fetch(`/api/meetings?id=${id}`, { method: "DELETE" })
      setMeetings((prev) => prev.filter((m) => m.id !== id))
    } catch (err) {
      console.error("Failed to delete:", err)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <RefreshCw className="h-8 w-8 text-black animate-spin" />
      </div>
    )
  }

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-black">Meetings & Prep</h1>
          <p className="text-sm text-[#717e92] mt-1">Auto-generated briefs for upcoming meetings</p>
        </div>
        <div className="flex items-center gap-2">
          {savedCalendarUrl && (
            <button
              onClick={syncCalendar}
              disabled={syncing}
              className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2.5 text-sm font-medium text-[#4c4c4c] hover:bg-[#F3F3F3] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
              {syncing ? "Syncing..." : "Sync Calendar"}
            </button>
          )}
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2.5 text-sm font-medium text-[#4c4c4c] hover:bg-[#F3F3F3] transition-colors"
          >
            <Link2 className="h-4 w-4" />
            {savedCalendarUrl ? "Change Calendar" : "Link Calendar"}
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Meeting
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="border border-[#E4E7EC] rounded-xl bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-black/5 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-black" />
            </div>
            <div>
              <p className="text-2xl font-bold text-black">{todayMeetings.length}</p>
              <p className="text-xs text-[#717e92]">Today</p>
            </div>
          </div>
        </div>
        <div className="border border-[#E4E7EC] rounded-xl bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Clock className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-black">{meetings.filter((m) => { const d = toLocalDate(m.date); return isFuture(d) || isToday(d) }).length}</p>
              <p className="text-xs text-[#717e92]">Upcoming</p>
            </div>
          </div>
        </div>
        <div className="border border-[#E4E7EC] rounded-xl bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <FileText className="h-5 w-5 text-emerald-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-black">{meetings.filter((m) => m.prepBrief).length}</p>
              <p className="text-xs text-[#717e92]">Briefs Ready</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 mb-6">
        {(["upcoming", "past", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              filter === f ? "bg-black text-white" : "text-[#717e92] hover:bg-[#F3F3F3]"
            )}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        {filteredMeetings.length === 0 && (
          <div className="border border-[#E4E7EC] rounded-xl bg-white p-12 text-center">
            <Calendar className="h-12 w-12 text-[#E4E7EC] mx-auto mb-3" />
            <p className="text-sm text-[#717e92]">No meetings found. Add one or import from your calendar.</p>
          </div>
        )}

        {todayMeetings.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold text-[#717e92] uppercase tracking-wider mb-3">Today</h2>
            <div className="space-y-2">
              {todayMeetings.map((m) => (
                <MeetingCard
                  key={m.id}
                  meeting={m}
                  isGenerating={generatingPrep === m.id}
                  onOpen={() => router.push(`/meetings/${m.id}`)}
                  onGeneratePrep={() => generatePrep(m.id)}
                  onDelete={() => deleteMeeting(m.id)}
                />
              ))}
            </div>
          </div>
        )}

        {tomorrowMeetings.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold text-[#717e92] uppercase tracking-wider mb-3">Tomorrow</h2>
            <div className="space-y-2">
              {tomorrowMeetings.map((m) => (
                <MeetingCard
                  key={m.id}
                  meeting={m}
                  isGenerating={generatingPrep === m.id}
                  onOpen={() => router.push(`/meetings/${m.id}`)}
                  onGeneratePrep={() => generatePrep(m.id)}
                  onDelete={() => deleteMeeting(m.id)}
                />
              ))}
            </div>
          </div>
        )}

        {otherMeetings.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold text-[#717e92] uppercase tracking-wider mb-3">
              {filter === "past" ? "Past Meetings" : "Later"}
            </h2>
            <div className="space-y-2">
              {otherMeetings.map((m) => (
                <MeetingCard
                  key={m.id}
                  meeting={m}
                  isGenerating={generatingPrep === m.id}
                  onOpen={() => router.push(`/meetings/${m.id}`)}
                  onGeneratePrep={() => generatePrep(m.id)}
                  onDelete={() => deleteMeeting(m.id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Meeting Modal */}
      {showAddModal && (
        <AddMeetingModal
          onClose={() => setShowAddModal(false)}
          onCreated={(m) => {
            setMeetings((prev) => [...prev, m].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()))
            setShowAddModal(false)
          }}
          currentUserId={currentUser?.id}
        />
      )}

      {/* Import Calendar Modal */}
      {showImportModal && (
        <ImportCalendarModal
          onClose={() => setShowImportModal(false)}
          onImported={() => {
            fetchMeetings()
            // Refresh saved calendar URL
            fetch("/api/settings")
              .then((r) => r.ok ? r.json() : null)
              .then((data) => {
                if (data?.calendarUrl) setSavedCalendarUrl(data.calendarUrl)
              })
              .catch(() => {})
            setShowImportModal(false)
          }}
          currentUserId={currentUser?.id}
        />
      )}
    </div>
  )
}

function MeetingCard({
  meeting,
  isGenerating,
  onOpen,
  onGeneratePrep,
  onDelete,
}: {
  meeting: Meeting
  isGenerating: boolean
  onOpen: () => void
  onGeneratePrep: () => void
  onDelete: () => void
}) {
  return (
    <div
      onClick={onOpen}
      className="border border-[#E4E7EC] rounded-xl bg-white p-4 cursor-pointer transition-all hover:border-black/30"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-black truncate">{meeting.personName}</h3>
            {meeting.prepBrief && (
              <span className="flex-shrink-0 h-5 px-1.5 rounded-full bg-emerald-500/10 text-emerald-600 text-[10px] font-medium flex items-center">
                Brief Ready
              </span>
            )}
          </div>

          {(() => {
            const attendees: { name: string; email: string; company?: string }[] = meeting.attendees ? JSON.parse(meeting.attendees) : []
            if (attendees.length > 0) {
              return (
                <div className="mt-0.5 space-y-0.5">
                  {attendees.slice(0, 3).map((a, idx) => (
                    <p key={idx} className="text-xs text-[#717e92] truncate">
                      {a.name}{a.company ? ` — ${a.company}` : ""} <span className="text-[#b0b8c4]">({a.email})</span>
                    </p>
                  ))}
                  {attendees.length > 3 && (
                    <p className="text-[11px] text-[#b0b8c4]">+{attendees.length - 3} more</p>
                  )}
                </div>
              )
            }
            if (meeting.personTitle || meeting.personCompany) {
              return (
                <p className="text-xs text-[#717e92] mt-0.5 truncate">
                  {meeting.personTitle}{meeting.personTitle && meeting.personCompany ? " at " : ""}{meeting.personCompany}
                </p>
              )
            }
            return null
          })()}

          <p className="text-xs text-[#717e92] mt-1">{meeting.title}</p>

          <div className="flex items-center gap-3 mt-2">
            <span className="flex items-center gap-1 text-[11px] text-[#717e92]">
              <Calendar className="h-3 w-3" />
              {(() => { const d = new Date(meeting.date); return format(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), "MMM d") })()}
            </span>
            {meeting.time && (
              <span className="flex items-center gap-1 text-[11px] text-[#717e92]">
                <Clock className="h-3 w-3" />
                {meeting.time}
              </span>
            )}
            {meeting.location && (
              <span className="flex items-center gap-1 text-[11px] text-[#717e92]">
                <MapPin className="h-3 w-3" />
                {meeting.location}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 ml-3">
          {!meeting.prepBrief && (
            <button
              onClick={(e) => { e.stopPropagation(); onGeneratePrep() }}
              disabled={isGenerating}
              className="p-1.5 rounded-lg text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors disabled:opacity-50"
              title="Generate prep brief"
            >
              {isGenerating ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onDelete() }}
            className="p-1.5 rounded-lg text-[#717e92] hover:bg-red-50 hover:text-red-500 transition-colors"
            title="Delete meeting"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <ChevronRight className="h-4 w-4 text-[#E4E7EC]" />
        </div>
      </div>
    </div>
  )
}

function AddMeetingModal({
  onClose,
  onCreated,
  currentUserId,
}: {
  onClose: () => void
  onCreated: (meeting: Meeting) => void
  currentUserId?: string
}) {
  const [form, setForm] = useState({
    title: "",
    personName: "",
    personTitle: "",
    personCompany: "",
    personLinkedIn: "",
    date: "",
    time: "",
    location: "",
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.personName || !form.date) return

    setSaving(true)
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, createdById: currentUserId }),
      })
      if (res.ok) {
        const meeting = await res.json()
        onCreated(meeting)
      }
    } catch (err) {
      console.error("Failed to create meeting:", err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-black">Add Meeting</h2>
          <button onClick={onClose} className="text-[#717e92] hover:text-black">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#717e92] mb-1">Meeting Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Intro call with Jane Smith"
              className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1">Person Name *</label>
              <input
                type="text"
                value={form.personName}
                onChange={(e) => setForm({ ...form, personName: e.target.value })}
                placeholder="Jane Smith"
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1">Their Title</label>
              <input
                type="text"
                value={form.personTitle}
                onChange={(e) => setForm({ ...form, personTitle: e.target.value })}
                placeholder="CEO"
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#717e92] mb-1">Company</label>
            <input
              type="text"
              value={form.personCompany}
              onChange={(e) => setForm({ ...form, personCompany: e.target.value })}
              placeholder="Acme Corp"
              className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1">Date *</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#717e92] mb-1">Time</label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#717e92] mb-1">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Zoom / Office / Restaurant"
              className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E4E7EC] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-black px-6 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
            >
              {saving ? "Adding..." : "Add Meeting"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ImportCalendarModal({
  onClose,
  onImported,
  currentUserId,
}: {
  onClose: () => void
  onImported: () => void
  currentUserId?: string
}) {
  const [mode, setMode] = useState<"link" | "file">("link")
  const [calendarUrl, setCalendarUrl] = useState("")
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ imported: number; total: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Load saved calendar URL on mount
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.calendarUrl) setCalendarUrl(data.calendarUrl)
      })
      .catch(() => {})
  }, [])

  const handleImportUrl = async () => {
    if (!calendarUrl.trim()) return
    setImporting(true)
    setError(null)
    try {
      const res = await fetch("/api/meetings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarUrl: calendarUrl.trim(), createdById: currentUserId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to import")
      } else {
        setResult(data)
      }
    } catch (err) {
      console.error("Import failed:", err)
      setError("Failed to connect. Check the URL and try again.")
    } finally {
      setImporting(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setImporting(true)
    setError(null)
    try {
      const text = await file.text()
      const res = await fetch("/api/meetings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ icsData: text, createdById: currentUserId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to import")
      } else {
        setResult(data)
      }
    } catch (err) {
      console.error("Import failed:", err)
      setError("Failed to import file.")
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-black">Import Calendar</h2>
          <button onClick={onClose} className="text-[#717e92] hover:text-black">
            <X className="h-5 w-5" />
          </button>
        </div>

        {result ? (
          <div className="border border-emerald-200 rounded-xl bg-emerald-50 p-4 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-emerald-700">
              Imported {result.imported} of {result.total} upcoming events
            </p>
            {result.imported === 0 && result.total > 0 && (
              <p className="text-xs text-emerald-600 mt-1">All events were already imported.</p>
            )}
            <button
              onClick={onImported}
              className="mt-3 rounded-xl bg-black px-6 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Mode Toggle */}
            <div className="flex items-center gap-1 bg-[#F3F3F3] rounded-lg p-1">
              <button
                onClick={() => { setMode("link"); setError(null) }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  mode === "link" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
                )}
              >
                <Link2 className="h-4 w-4" />
                Calendar Link
              </button>
              <button
                onClick={() => { setMode("file"); setError(null) }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  mode === "file" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
                )}
              >
                <Upload className="h-4 w-4" />
                Upload File
              </button>
            </div>

            {mode === "link" ? (
              <div className="space-y-4">
                <p className="text-sm text-[#717e92]">
                  Paste a public calendar link (.ics URL) and we&apos;ll pull in your upcoming meetings. The link is saved so you can re-sync anytime.
                </p>

                <div>
                  <label className="block text-sm font-medium text-[#717e92] mb-1.5">Calendar URL</label>
                  <input
                    type="url"
                    value={calendarUrl}
                    onChange={(e) => setCalendarUrl(e.target.value)}
                    placeholder="https://calendar.google.com/calendar/ical/..."
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Where to find your link</p>
                  <div className="border border-[#E4E7EC] rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Building2 className="h-3.5 w-3.5 text-[#717e92]" />
                      <span className="text-xs font-medium text-black">iCloud</span>
                    </div>
                    <p className="text-[11px] text-[#717e92]">Calendar app → Right-click calendar → Share → check Public Calendar → copy the link</p>
                  </div>
                  <div className="border border-[#E4E7EC] rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <User className="h-3.5 w-3.5 text-[#717e92]" />
                      <span className="text-xs font-medium text-black">Google Calendar</span>
                    </div>
                    <p className="text-[11px] text-[#717e92]">Settings → Calendar settings → Secret address in iCal format → copy the link</p>
                  </div>
                  <div className="border border-[#E4E7EC] rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                      <span className="text-xs font-medium text-black">Outlook</span>
                    </div>
                    <p className="text-[11px] text-[#717e92]">Settings → Calendar → Shared calendars → Publish a calendar → copy the ICS link</p>
                  </div>
                </div>

                {error && (
                  <div className="border border-red-200 rounded-xl bg-red-50 p-3">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <button
                  onClick={handleImportUrl}
                  disabled={importing || !calendarUrl.trim()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
                >
                  {importing ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  {importing ? "Importing..." : "Sync Calendar"}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#717e92]">
                  Export your calendar as an .ics file, then upload it here.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".ics"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {error && (
                  <div className="border border-red-200 rounded-xl bg-red-50 p-3">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importing}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#E4E7EC] bg-[#F9FAFB] px-4 py-6 text-sm font-medium text-[#717e92] hover:border-black/30 hover:text-black transition-colors disabled:opacity-50"
                >
                  {importing ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                  {importing ? "Importing..." : "Upload .ics File"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
