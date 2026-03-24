"use client"

import { useState, useEffect } from "react"
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isSameDay, addMonths, subMonths } from "date-fns"
import { ChevronLeft, ChevronRight, X, Trash2, Users } from "lucide-react"
import { useTeamMember } from "@/lib/TeamMemberContext"

interface ScheduleEvent {
  id: string
  title: string
  date: string
  time: string | null
  guestName: string | null
  type: string
  notes: string | null
  assignedToId: string | null
  assignedTo: { id: string; name: string; initials: string } | null
}

const EVENT_TYPES = [
  { value: "SHOOT", label: "Shoot", color: "bg-black text-white" },
  { value: "EDIT", label: "Edit", color: "bg-[#717e92] text-white" },
  { value: "PUBLISH", label: "Publish", color: "bg-green-600 text-white" },
  { value: "MEETING", label: "Meeting", color: "bg-blue-600 text-white" },
  { value: "OTHER", label: "Other", color: "bg-[#E4E7EC] text-black" },
]

function getEventColor(type: string) {
  return EVENT_TYPES.find((t) => t.value === type)?.color || "bg-[#E4E7EC] text-black"
}

export default function PodcastCalendar() {
  const { members } = useTeamMember()
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [events, setEvents] = useState<ScheduleEvent[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [newEvent, setNewEvent] = useState({ title: "", time: "", guestName: "", type: "SHOOT", notes: "", assignedToId: "" })

  const fetchEvents = async () => {
    try {
      const month = currentMonth.getMonth() + 1
      const year = currentMonth.getFullYear()
      const res = await fetch(`/api/podcast/schedule?month=${month}&year=${year}`)
      if (res.ok) {
        setEvents(await res.json())
      }
    } catch {
      // silent fail
    }
  }

  useEffect(() => {
    fetchEvents()
  }, [currentMonth])

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newEvent.title.trim() || !selectedDate) return

    try {
      const res = await fetch("/api/podcast/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newEvent.title.trim(),
          date: selectedDate.toISOString(),
          time: newEvent.time || null,
          guestName: newEvent.guestName || null,
          type: newEvent.type,
          notes: newEvent.notes || null,
          assignedToId: newEvent.assignedToId || null,
        }),
      })
      if (res.ok) {
        await fetchEvents()
        setShowAddModal(false)
        setNewEvent({ title: "", time: "", guestName: "", type: "SHOOT", notes: "", assignedToId: "" })
      }
    } catch {
      // silent fail
    }
  }

  const handleDeleteEvent = async (id: string) => {
    try {
      await fetch(`/api/podcast/schedule?id=${id}`, { method: "DELETE" })
      setEvents((prev) => prev.filter((e) => e.id !== id))
    } catch {
      // silent fail
    }
  }

  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const calStart = startOfWeek(monthStart)
  const calEnd = endOfWeek(monthEnd)

  const days: Date[] = []
  let day = calStart
  while (day <= calEnd) {
    days.push(day)
    day = addDays(day, 1)
  }

  const weeks: Date[][] = []
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7))
  }

  const getEventsForDay = (date: Date) =>
    events.filter((e) => isSameDay(new Date(e.date), date))

  const today = new Date()

  return (
    <div className="border border-[#E4E7EC] rounded-xl bg-white">
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#E4E7EC]">
        <h2 className="text-sm font-bold text-black uppercase tracking-wide">Schedule</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-1.5 rounded-lg hover:bg-[#F3F3F3] text-[#717e92] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-black min-w-[140px] text-center">
            {format(currentMonth, "MMMM yyyy")}
          </span>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-1.5 rounded-lg hover:bg-[#F3F3F3] text-[#717e92] transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-[#E4E7EC]">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="px-2 py-2 text-center text-[11px] font-semibold text-[#717e92] uppercase tracking-wide">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b border-[#E4E7EC] last:border-b-0">
            {week.map((day, di) => {
              const dayEvents = getEventsForDay(day)
              const isToday = isSameDay(day, today)
              const isCurrentMonth = isSameMonth(day, currentMonth)

              return (
                <div
                  key={di}
                  className={`min-h-[90px] p-1.5 border-r border-[#E4E7EC] last:border-r-0 cursor-pointer hover:bg-[#F9FAFB] transition-colors ${
                    !isCurrentMonth ? "bg-[#FAFAFA]" : ""
                  }`}
                  onClick={() => {
                    setSelectedDate(day)
                    setNewEvent({ title: "", time: "", guestName: "", type: "SHOOT", notes: "", assignedToId: "" })
                    setShowAddModal(true)
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? "bg-black text-white"
                          : isCurrentMonth
                          ? "text-black"
                          : "text-[#717e92]/40"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map((event) => (
                      <div
                        key={event.id}
                        className={`group relative text-[10px] font-medium px-1.5 py-0.5 rounded truncate ${getEventColor(event.type)}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {event.time && <span className="mr-1">{event.time}</span>}
                        {event.title}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteEvent(event.id)
                          }}
                          className="absolute right-0.5 top-0.5 hidden group-hover:block"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-[10px] text-[#717e92] px-1">+{dayEvents.length - 3} more</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-5 py-3 border-t border-[#E4E7EC]">
        {EVENT_TYPES.map((type) => (
          <div key={type.value} className="flex items-center gap-1.5">
            <div className={`w-2.5 h-2.5 rounded-sm ${type.color.split(" ")[0]}`} />
            <span className="text-[11px] text-[#717e92]">{type.label}</span>
          </div>
        ))}
      </div>

      {/* Add Event Modal */}
      {showAddModal && selectedDate && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3">
                <div>
                  <h2 className="text-sm font-semibold text-black">Add Event</h2>
                  <p className="text-xs text-[#717e92]">{format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddEvent} className="p-5 space-y-3">
                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1 block">Title *</label>
                  <input
                    type="text"
                    value={newEvent.title}
                    onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    placeholder="e.g. Shoot: Marc Andreessen"
                    required
                    autoFocus
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Time</label>
                    <input
                      type="text"
                      value={newEvent.time}
                      onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                      placeholder="e.g. 2:00 PM"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#717e92] mb-1 block">Guest</label>
                    <input
                      type="text"
                      value={newEvent.guestName}
                      onChange={(e) => setNewEvent({ ...newEvent, guestName: e.target.value })}
                      placeholder="Guest name"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1 block">Type</label>
                  <div className="flex gap-2">
                    {EVENT_TYPES.map((type) => (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => setNewEvent({ ...newEvent, type: type.value })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          newEvent.type === type.value
                            ? type.color
                            : "bg-[#F3F3F3] text-[#717e92] hover:bg-[#E4E7EC]"
                        }`}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#717e92] mb-1">
                    <Users className="h-3 w-3" /> Assign to
                  </label>
                  <select
                    value={newEvent.assignedToId}
                    onChange={(e) => setNewEvent({ ...newEvent, assignedToId: e.target.value })}
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                  >
                    <option value="">No one</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1 block">Notes</label>
                  <textarea
                    value={newEvent.notes}
                    onChange={(e) => setNewEvent({ ...newEvent, notes: e.target.value })}
                    placeholder="Any additional details..."
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors resize-none h-16"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors"
                  >
                    Add Event
                  </button>
                </div>
              </form>

              {/* Events on selected day */}
              {getEventsForDay(selectedDate).length > 0 && (
                <div className="border-t border-[#E4E7EC] px-5 py-3">
                  <p className="text-xs font-semibold text-[#717e92] uppercase tracking-wide mb-2">Events this day</p>
                  <div className="space-y-1.5">
                    {getEventsForDay(selectedDate).map((event) => (
                      <div key={event.id} className="flex items-center justify-between rounded-lg bg-[#F9FAFB] px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getEventColor(event.type).split(" ")[0]}`} />
                          <span className="text-xs font-medium text-black truncate">{event.title}</span>
                          {event.time && <span className="text-[10px] text-[#717e92] flex-shrink-0">{event.time}</span>}
                        </div>
                        <button
                          onClick={() => handleDeleteEvent(event.id)}
                          className="text-[#717e92] hover:text-red-500 transition-colors flex-shrink-0 ml-2"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
