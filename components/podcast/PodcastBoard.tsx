"use client"

import { useState, useCallback, useEffect } from "react"
import { DragDropContext, type DropResult } from "@hello-pangea/dnd"
import { X, Calendar, Mic, Film } from "lucide-react"
import PodcastColumn from "./PodcastColumn"
import GuestDrawer from "./GuestDrawer"
import { PODCAST_STAGES, PODCAST_STAGE_CONFIG } from "@/lib/utils"
import type { GuestData } from "./GuestCard"

interface PodcastBoardProps {
  initialGuests: GuestData[]
}

export default function PodcastBoard({ initialGuests }: PodcastBoardProps) {
  const [guests, setGuests] = useState<GuestData[]>(initialGuests)
  const [selectedGuest, setSelectedGuest] = useState<GuestData | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [interviewModal, setInterviewModal] = useState<{ guestId: string; guestName: string } | null>(null)
  const [interviewDate, setInterviewDate] = useState("")
  const [interviewTime, setInterviewTime] = useState("")
  const [submittingInterview, setSubmittingInterview] = useState(false)
  const [editDeadlineModal, setEditDeadlineModal] = useState<{ guestId: string; guestName: string } | null>(null)
  const [editDeadlineDate, setEditDeadlineDate] = useState("")
  const [submittingEditDeadline, setSubmittingEditDeadline] = useState(false)

  useEffect(() => {
    setGuests(initialGuests)
  }, [initialGuests])

  const guestsByStage = useCallback(() => {
    const grouped: Record<string, GuestData[]> = {}
    for (const stage of PODCAST_STAGES) {
      grouped[stage] = guests
        .filter((g) => g.stage === stage)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    }
    return grouped
  }, [guests])

  const STAGE_TASK_TITLES: Record<string, string> = {
    RESPONDED: "Follow up with",
    IMPENDING: "Prepare interview for",
    SHOT: "Edit",
    EDITED: "Review edit for",
    PUBLISHED: "Promote",
  }

  const handleDragEnd = async (result: DropResult) => {
    const { draggableId, destination } = result
    if (!destination) return

    const newStage = destination.droppableId
    const guest = guests.find((g) => g.id === draggableId)
    if (!guest || guest.stage === newStage) return

    // Move the card optimistically
    setGuests((prev) =>
      prev.map((g) => (g.id === draggableId ? { ...g, stage: newStage } : g))
    )

    try {
      await fetch("/api/podcast", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: draggableId, stage: newStage }),
      })
    } catch (error) {
      console.error("Failed to update stage:", error)
    }

    // Create a task for the media team on every stage transition (except PROSPECTIVE)
    const taskPrefix = STAGE_TASK_TITLES[newStage]
    if (taskPrefix) {
      const stageLabel = PODCAST_STAGE_CONFIG[newStage as keyof typeof PODCAST_STAGE_CONFIG]?.label || newStage
      await fetch("/api/notifications/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `"${guest.name}" episode moved to ${stageLabel}`,
          createTask: {
            title: `${taskPrefix} "${guest.name}" episode`,
            description: `Episode moved to ${stageLabel}`,
            relatedId: guest.id,
          },
        }),
      })
    }

    // Prompt for interview date when moving to IMPENDING
    if (newStage === "IMPENDING") {
      setInterviewDate("")
      setInterviewTime("")
      setInterviewModal({ guestId: draggableId, guestName: guest.name })
    }

    // Prompt for edit deadline when moving to SHOT
    if (newStage === "SHOT") {
      setEditDeadlineDate("")
      setEditDeadlineModal({ guestId: draggableId, guestName: guest.name })
    }
  }

  const handleInterviewSubmit = async () => {
    if (!interviewModal || !interviewDate) return
    setSubmittingInterview(true)

    try {
      const dateTime = interviewTime
        ? new Date(`${interviewDate}T${interviewTime}`).toISOString()
        : new Date(`${interviewDate}T09:00`).toISOString()

      await fetch("/api/podcast/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Interview: ${interviewModal.guestName}`,
          date: dateTime,
          type: "SHOOT",
          notes: `Podcast interview with ${interviewModal.guestName}`,
        }),
      })
    } catch (error) {
      console.error("Failed to schedule interview:", error)
    }

    setSubmittingInterview(false)
    setInterviewModal(null)
  }

  const handleEditDeadlineSubmit = async () => {
    if (!editDeadlineModal || !editDeadlineDate) return
    setSubmittingEditDeadline(true)

    try {
      const deadlineDate = new Date(`${editDeadlineDate}T17:00`).toISOString()

      // Add edit deadline to calendar
      await fetch("/api/podcast/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Edit Deadline: ${editDeadlineModal.guestName}`,
          date: deadlineDate,
          type: "EDITED",
          notes: `Edit deadline for ${editDeadlineModal.guestName} episode`,
        }),
      })

      // Update existing media team tasks with the deadline
      await fetch("/api/tasks/set-deadline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relatedId: editDeadlineModal.guestId,
          dueDate: deadlineDate,
        }),
      })
    } catch (error) {
      console.error("Failed to set edit deadline:", error)
    }

    setSubmittingEditDeadline(false)
    setEditDeadlineModal(null)
  }

  const handleCardClick = (guest: GuestData) => {
    setSelectedGuest(guest)
    setDrawerOpen(true)
  }

  const handleUpdate = async (id: string, data: Partial<GuestData>) => {
    try {
      const res = await fetch(`/api/podcast/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        const updated = await res.json()
        setGuests((prev) => prev.map((g) => (g.id === id ? { ...g, ...updated } : g)))
        if (selectedGuest?.id === id) {
          setSelectedGuest((prev) => prev ? { ...prev, ...updated } : null)
        }
      }
    } catch (error) {
      console.error("Failed to update guest:", error)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/podcast/${id}`, { method: "DELETE" })
      setGuests((prev) => prev.filter((g) => g.id !== id))
      setDrawerOpen(false)
    } catch (error) {
      console.error("Failed to delete guest:", error)
    }
  }

  const grouped = guestsByStage()

  return (
    <>
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-3 pb-4">
          {PODCAST_STAGES.map((stage) => (
            <PodcastColumn
              key={stage}
              stageKey={stage}
              label={PODCAST_STAGE_CONFIG[stage].label}
              guests={grouped[stage] || []}
              onCardClick={handleCardClick}
            />
          ))}
        </div>
      </DragDropContext>

      <GuestDrawer
        guest={selectedGuest}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />

      {/* Edit Deadline Modal */}
      {editDeadlineModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setEditDeadlineModal(null)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
                    <Film className="h-4 w-4 text-purple-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-black">Edit Deadline</h2>
                    <p className="text-xs text-[#717e92]">{editDeadlineModal.guestName} — Shot complete</p>
                  </div>
                </div>
                <button
                  onClick={() => setEditDeadlineModal(null)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-[#717e92]">
                  When does the edit need to be completed? This will be added to the calendar and the media team will be notified.
                </p>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                    Deadline <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    value={editDeadlineDate}
                    onChange={(e) => setEditDeadlineDate(e.target.value)}
                    autoFocus
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setEditDeadlineModal(null)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Skip
                  </button>
                  <button
                    onClick={handleEditDeadlineSubmit}
                    disabled={submittingEditDeadline || !editDeadlineDate}
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40"
                  >
                    {submittingEditDeadline ? "Saving..." : "Set Deadline & Notify Team"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Interview Scheduling Modal */}
      {interviewModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setInterviewModal(null)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <Mic className="h-4 w-4 text-blue-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-black">Schedule Interview</h2>
                    <p className="text-xs text-[#717e92]">{interviewModal.guestName}</p>
                  </div>
                </div>
                <button
                  onClick={() => setInterviewModal(null)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                    Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    autoFocus
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                    Time
                  </label>
                  <input
                    type="time"
                    value={interviewTime}
                    onChange={(e) => setInterviewTime(e.target.value)}
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setInterviewModal(null)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Skip
                  </button>
                  <button
                    onClick={handleInterviewSubmit}
                    disabled={submittingInterview || !interviewDate}
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40"
                  >
                    {submittingInterview ? "Scheduling..." : "Add to Calendar"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
