"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import {
  ArrowLeft, RefreshCw, FileText, Calendar, Clock, MapPin,
  ExternalLink, Users, Briefcase, TrendingUp, PenLine, Check
} from "lucide-react"
import { format } from "date-fns"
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
  notes: string | null
  prepBrief: string | null
  prepGeneratedAt: string | null
  createdById: string | null
  createdBy: { name: string; initials: string } | null
  createdAt: string
}

export default function MeetingPrepPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [notes, setNotes] = useState("")
  const [editingNotes, setEditingNotes] = useState(false)
  const [savingNotes, setSavingNotes] = useState(false)
  const notesRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    fetch(`/api/meetings/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found")
        return r.json()
      })
      .then((data) => {
        setMeeting(data)
        setNotes(data.notes || "")
      })
      .catch(() => router.push("/meetings"))
      .finally(() => setLoading(false))
  }, [id, router])

  const saveNotes = useCallback(async () => {
    setSavingNotes(true)
    try {
      const res = await fetch(`/api/meetings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      })
      if (res.ok) {
        const updated = await res.json()
        setMeeting(updated)
        setEditingNotes(false)
      }
    } catch (err) {
      console.error("Failed to save notes:", err)
    } finally {
      setSavingNotes(false)
    }
  }, [id, notes])

  const generatePrep = async () => {
    setGenerating(true)
    try {
      const res = await fetch(`/api/meetings/${id}/prep`, { method: "POST" })
      if (res.ok) {
        const updated = await res.json()
        setMeeting(updated)
      }
    } catch (err) {
      console.error("Failed to generate prep:", err)
    } finally {
      setGenerating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <RefreshCw className="h-8 w-8 text-black animate-spin" />
      </div>
    )
  }

  if (!meeting) return null

  const attendees: { name: string; email: string; company?: string; linkedin?: string }[] = meeting.attendees
    ? JSON.parse(meeting.attendees)
    : []

  // Parse the markdown brief into structured sections
  const sections = meeting.prepBrief ? parseBriefSections(meeting.prepBrief) : []

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back button */}
      <button
        onClick={() => router.push("/meetings")}
        className="flex items-center gap-2 text-sm text-[#717e92] hover:text-black transition-colors mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Meetings
      </button>

      {/* Meeting header card */}
      <div className="border border-[#E4E7EC] rounded-xl bg-white p-6 mb-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-bold text-black">{meeting.title}</h1>

            <div className="flex items-center gap-4 mt-3">
              <span className="flex items-center gap-1.5 text-sm text-[#717e92]">
                <Calendar className="h-4 w-4" />
                {(() => { const d = new Date(meeting.date); return format(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), "EEEE, MMMM d, yyyy") })()}
              </span>
              {meeting.time && (
                <span className="flex items-center gap-1.5 text-sm text-[#717e92]">
                  <Clock className="h-4 w-4" />
                  {meeting.time}
                </span>
              )}
              {meeting.location && (
                <span className="flex items-center gap-1.5 text-sm text-[#717e92]">
                  <MapPin className="h-4 w-4" />
                  {meeting.location}
                </span>
              )}
            </div>

            {attendees.length > 0 && (
              <div className="mt-4">
                <div className="flex items-center gap-1.5 mb-2">
                  <Users className="h-4 w-4 text-[#717e92]" />
                  <span className="text-xs font-semibold text-[#717e92] uppercase tracking-wider">Attendees</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {attendees.map((a, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-lg bg-[#F3F3F3] px-3 py-1.5">
                      <div className="h-6 w-6 rounded-full bg-black flex items-center justify-center flex-shrink-0">
                        <span className="text-[9px] font-bold text-white">
                          {a.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium text-black leading-tight">{a.name}</p>
                          {a.linkedin && (
                            <a
                              href={a.linkedin}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#0A66C2] hover:text-[#004182] transition-colors"
                              title="View LinkedIn profile"
                            >
                              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                              </svg>
                            </a>
                          )}
                        </div>
                        <p className="text-[11px] text-[#717e92] leading-tight">
                          {a.company ? `${a.company} — ` : ""}{a.email}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-4">
            <button
              onClick={generatePrep}
              disabled={generating}
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50",
                meeting.prepBrief
                  ? "border border-[#E4E7EC] bg-white text-[#4c4c4c] hover:bg-[#F3F3F3]"
                  : "bg-black text-white hover:bg-black/90"
              )}
            >
              {generating ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              {generating ? "Generating..." : meeting.prepBrief ? "Regenerate" : "Generate Brief"}
            </button>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="border border-[#E4E7EC] rounded-xl bg-white p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-amber-100 flex items-center justify-center">
              <PenLine className="h-4 w-4 text-amber-600" />
            </div>
            <h2 className="text-sm font-semibold text-black">Meeting Notes</h2>
          </div>
          {!editingNotes ? (
            <button
              onClick={() => {
                setEditingNotes(true)
                setTimeout(() => notesRef.current?.focus(), 50)
              }}
              className="text-xs text-[#717e92] hover:text-black transition-colors"
            >
              {notes ? "Edit" : "Add notes"}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setNotes(meeting.notes || "")
                  setEditingNotes(false)
                }}
                className="text-xs text-[#717e92] hover:text-black transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveNotes}
                disabled={savingNotes}
                className="flex items-center gap-1 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
              >
                <Check className="h-3 w-3" />
                {savingNotes ? "Saving..." : "Save"}
              </button>
            </div>
          )}
        </div>

        {editingNotes ? (
          <textarea
            ref={notesRef}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add your meeting notes here..."
            className="w-full min-h-[120px] rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-3 py-2.5 text-sm text-black placeholder:text-[#b0b8c4] focus:outline-none focus:ring-1 focus:ring-black/20 resize-y"
          />
        ) : notes ? (
          <div className="text-sm text-[#4c4c4c] whitespace-pre-wrap leading-relaxed">
            {notes}
          </div>
        ) : (
          <p className="text-sm text-[#b0b8c4]">No notes yet. Click &quot;Add notes&quot; to get started.</p>
        )}
      </div>

      {/* Prep Brief Content */}
      {meeting.prepBrief ? (
        <div className="space-y-4">
          {sections.map((section, idx) => (
            <SectionCard key={idx} section={section} />
          ))}

          {meeting.prepGeneratedAt && (
            <p className="text-[11px] text-[#b0b8c4] text-center pt-2">
              Generated {format(new Date(meeting.prepGeneratedAt), "MMM d, yyyy 'at' h:mm a")}
            </p>
          )}
        </div>
      ) : (
        <div className="border border-[#E4E7EC] rounded-xl bg-white p-12 text-center">
          <FileText className="h-12 w-12 text-[#E4E7EC] mx-auto mb-3" />
          <p className="text-sm text-[#717e92] mb-1">No prep brief generated yet</p>
          <p className="text-xs text-[#b0b8c4]">
            Click &quot;Generate Brief&quot; to compile research on attendees and their companies
          </p>
        </div>
      )}
    </div>
  )
}

interface BriefSection {
  title: string
  lines: string[]
}

function parseBriefSections(markdown: string): BriefSection[] {
  const sections: BriefSection[] = []
  const lines = markdown.split("\n")
  let current: BriefSection | null = null

  for (const line of lines) {
    // Skip the top-level heading and the date/meta line (already shown in header)
    if (line.startsWith("# ")) continue
    // Skip the "Attendees" section heading and attendee list items (already shown in header)
    if (line.startsWith("## Attendees") || line.startsWith("## About")) {
      // Skip until next section
      current = { title: "__skip__", lines: [] }
      continue
    }

    if (line.startsWith("## ")) {
      current = { title: line.slice(3), lines: [] }
      sections.push(current)
      continue
    }

    // Skip meta lines that are just the date repeated
    if (!current && line.trim() && !line.startsWith("#")) continue

    if (current && current.title !== "__skip__") {
      if (line.trim() !== "") {
        current.lines.push(line)
      }
    }
  }

  return sections.filter((s) => s.title !== "__skip__" && s.lines.length > 0)
}

function getSectionIcon(title: string) {
  const lower = title.toLowerCase()
  if (lower.includes("portfolio")) return <Briefcase className="h-4 w-4" />
  if (lower.includes("pipeline")) return <TrendingUp className="h-4 w-4" />
  if (lower.includes("news")) return <ExternalLink className="h-4 w-4" />
  return <FileText className="h-4 w-4" />
}

function getSectionStyle(title: string) {
  const lower = title.toLowerCase()
  if (lower.includes("portfolio")) return "border-emerald-200 bg-emerald-50/50"
  if (lower.includes("pipeline")) return "border-blue-200 bg-blue-50/50"
  return "border-[#E4E7EC] bg-white"
}

function getSectionIconStyle(title: string) {
  const lower = title.toLowerCase()
  if (lower.includes("portfolio")) return "bg-emerald-100 text-emerald-600"
  if (lower.includes("pipeline")) return "bg-blue-100 text-blue-600"
  return "bg-[#F3F3F3] text-[#717e92]"
}

function SectionCard({ section }: { section: BriefSection }) {
  const isNews = section.title.toLowerCase().includes("news")

  return (
    <div className={cn("border rounded-xl p-5", getSectionStyle(section.title))}>
      <div className="flex items-center gap-2.5 mb-3">
        <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center", getSectionIconStyle(section.title))}>
          {getSectionIcon(section.title)}
        </div>
        <h2 className="text-sm font-semibold text-black">{section.title}</h2>
      </div>

      {isNews ? (
        <div className="space-y-3">
          <NewsArticles lines={section.lines} />
        </div>
      ) : (
        <div className="space-y-1 pl-0.5">
          {section.lines.map((line, i) => (
            <DataLine key={i} line={line} />
          ))}
        </div>
      )}
    </div>
  )
}

function NewsArticles({ lines }: { lines: string[] }) {
  // Group lines into articles: each article starts with "- [Title](url)"
  const articles: { title: string; url: string; meta: string; snippet: string }[] = []
  let current: { title: string; url: string; meta: string; snippet: string } | null = null

  for (const line of lines) {
    const linkMatch = line.match(/^- \[(.+?)\]\((.+?)\)/)
    if (linkMatch) {
      if (current) articles.push(current)
      current = { title: linkMatch[1], url: linkMatch[2], meta: "", snippet: "" }
      continue
    }
    if (current) {
      const trimmed = line.trim()
      if (trimmed.startsWith("*") && trimmed.endsWith("*")) {
        current.meta = trimmed.slice(1, -1)
      } else if (trimmed) {
        current.snippet = trimmed
      }
    }
  }
  if (current) articles.push(current)

  if (articles.length === 0) {
    return <p className="text-sm text-[#717e92]">No recent articles found.</p>
  }

  return (
    <>
      {articles.map((article, i) => (
        <a
          key={i}
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-lg border border-[#E4E7EC] bg-white p-3.5 hover:border-black/20 hover:shadow-sm transition-all group"
        >
          <div className="flex items-start gap-2.5">
            <ExternalLink className="h-4 w-4 mt-0.5 flex-shrink-0 text-[#b0b8c4] group-hover:text-black transition-colors" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-black group-hover:underline leading-snug">
                {article.title}
              </p>
              {article.meta && (
                <p className="text-[11px] text-[#717e92] mt-1">{article.meta}</p>
              )}
              {article.snippet && (
                <p className="text-xs text-[#717e92] mt-1 leading-relaxed">{article.snippet}</p>
              )}
            </div>
          </div>
        </a>
      ))}
    </>
  )
}

function DataLine({ line }: { line: string }) {
  // Bold label: value pattern
  const boldMatch = line.match(/^- \*\*(.+?)\*\*\s*(.*)/)
  if (boldMatch) {
    return (
      <div className="flex items-baseline gap-2 py-0.5">
        <span className="text-sm font-medium text-black whitespace-nowrap">{boldMatch[1]}</span>
        <span className="text-sm text-[#4c4c4c]">{boldMatch[2]}</span>
      </div>
    )
  }

  // Plain list item
  if (line.startsWith("- ")) {
    return <p className="text-sm text-[#4c4c4c] py-0.5">{line.slice(2)}</p>
  }

  // Fallback
  const cleaned = line.replace(/\*\*(.+?)\*\*/g, "$1").trim()
  if (cleaned) {
    return <p className="text-sm text-[#4c4c4c]">{cleaned}</p>
  }
  return null
}
