"use client"

import { useState, useEffect, useCallback } from "react"
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  addDays, isSameMonth, isSameDay, addMonths, subMonths, isAfter, isBefore, addWeeks, startOfDay
} from "date-fns"
import {
  X, ChevronLeft, ChevronRight, ChevronDown, Trash2,
  MapPin, Calendar,
  Link2, Sparkles, RefreshCw, Users
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useTeamMember } from "@/lib/TeamMemberContext"

interface CalendarEvent {
  id: string
  title: string
  date: string
  time: string | null
  endTime: string | null
  location: string | null
  description: string | null
  type: string
  source: string
  createdBy: { id: string; name: string; initials: string } | null
  createdAt: string
}

const EVENT_TYPES = [
  { value: "EVENT", label: "Event", color: "bg-black text-white" },
  { value: "MEETING", label: "Meeting", color: "bg-blue-600 text-white" },
  { value: "TRAVEL", label: "Travel", color: "bg-purple-600 text-white" },
  { value: "DINNER", label: "Dinner", color: "bg-amber-600 text-white" },
  { value: "PERSONAL", label: "Personal", color: "bg-green-600 text-white" },
  { value: "OTHER", label: "Other", color: "bg-[#E4E7EC] text-black" },
]

interface TeamMember {
  id: string
  name: string
  initials: string
  team: string
  role: string | null
  calendarUrl: string | null
  calendarSource: string | null
  calendarSyncedAt: string | null
}

type CalendarView = "day" | "week" | "month"

const PERSON_COLORS = [
  "bg-blue-500", "bg-purple-500", "bg-emerald-500", "bg-amber-500",
  "bg-rose-500", "bg-cyan-500", "bg-indigo-500", "bg-orange-500",
]

const HOURS = Array.from({ length: 16 }, (_, i) => i + 7) // 7AM to 10PM

function getEventColor(type: string) {
  return EVENT_TYPES.find((t) => t.value === type)?.color || "bg-[#E4E7EC] text-black"
}

export default function EADashboardPage() {
  const { currentUser } = useTeamMember()
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([])
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState(new Date())
  const [calendarView, setCalendarView] = useState<CalendarView>("month")
  const [loading, setLoading] = useState(true)

  // Multi-person day view
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]) // array of member IDs
  const [showPeoplePicker, setShowPeoplePicker] = useState(false)

  // Modals
  const [showAddEvent, setShowAddEvent] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [showCalendarConnect, setShowCalendarConnect] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<string | null>(null)
  const [calendarUrl, setCalendarUrl] = useState("")
  const [calendarSource, setCalendarSource] = useState<"GOOGLE" | "APPLE">("GOOGLE")
  const [syncForMemberId, setSyncForMemberId] = useState<string>("")
  const [showConnectedCalendars, setShowConnectedCalendars] = useState(false)

  // New event form
  const [newEvent, setNewEvent] = useState({
    title: "", time: "", endTime: "", location: "", description: "", type: "EVENT",
  })

  const fetchCalendarEvents = useCallback(async () => {
    try {
      const month = currentMonth.getMonth() + 1
      const year = currentMonth.getFullYear()
      const res = await fetch(`/api/ea/calendar?month=${month}&year=${year}`)
      if (res.ok) setCalendarEvents(await res.json())
    } catch { /* silent */ }
  }, [currentMonth])

  const fetchTeamMembers = useCallback(async () => {
    try {
      const res = await fetch("/api/team-members")
      if (res.ok) {
        const members = await res.json()
        setTeamMembers(members)
      }
    } catch { /* silent */ }
  }, [])

  useEffect(() => {
    Promise.all([fetchCalendarEvents(), fetchTeamMembers()]).then(() => setLoading(false))
  }, [fetchCalendarEvents, fetchTeamMembers])

  // Auto-select current user so they see their own calendar by default
  useEffect(() => {
    if (currentUser && teamMembers.length > 0 && selectedPeople.length === 0) {
      setSelectedPeople([currentUser.id])
    }
  }, [currentUser, teamMembers]) // eslint-disable-line react-hooks/exhaustive-deps

  const togglePerson = (id: string) => {
    setSelectedPeople((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id])
  }

  const getEventsForDayAndPerson = (date: Date, personId: string) =>
    calendarEvents.filter((e) => isSameDay(new Date(e.date), date) && e.createdBy?.id === personId)

  // Get consistent color for a member based on their position in the team list
  const getPersonColor = (memberId: string) => {
    const idx = teamMembers.findIndex((m) => m.id === memberId)
    return PERSON_COLORS[idx >= 0 ? idx % PERSON_COLORS.length : 0]
  }

  // Filter events by selected people (if any selected)
  const getFilteredEventsForDay = (date: Date) => {
    const dayEvents = getEventsForDay(date)
    if (selectedPeople.length === 0) return dayEvents
    return dayEvents.filter((e) => e.createdBy && selectedPeople.includes(e.createdBy.id))
  }


  const handleAddEvent = async () => {
    if (!newEvent.title.trim() || !selectedDate) return
    try {
      const res = await fetch("/api/ea/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newEvent, date: selectedDate.toISOString(),
          time: newEvent.time || null, endTime: newEvent.endTime || null,
          location: newEvent.location || null, description: newEvent.description || null,
          source: "MANUAL", createdById: currentUser?.id,
        }),
      })
      if (res.ok) {
        await fetchCalendarEvents()
        setShowAddEvent(false)
        setNewEvent({ title: "", time: "", endTime: "", location: "", description: "", type: "EVENT" })
      }
    } catch { /* silent */ }
  }

  const handleDeleteEvent = async (id: string) => {
    try {
      await fetch(`/api/ea/calendar?id=${id}`, { method: "DELETE" })
      setCalendarEvents((prev) => prev.filter((e) => e.id !== id))
    } catch { /* silent */ }
  }

  const handleSyncCalendar = async () => {
    if (!calendarUrl.trim()) return
    setSyncing(true)
    setSyncResult(null)
    try {
      const memberId = syncForMemberId || currentUser?.id
      const res = await fetch("/api/ea/calendar/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: calendarUrl.trim().replace(/^webcal:\/\//, "https://"), source: calendarSource, createdById: memberId }),
      })
      const data = await res.json()
      if (res.ok) {
        // Save the calendar URL on the team member for future re-syncs
        if (memberId) {
          await fetch("/api/team-members", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: memberId, calendarUrl: calendarUrl.trim(), calendarSource, calendarSyncedAt: new Date().toISOString() }),
          })
          await fetchTeamMembers()
        }
        setSyncResult(`Synced ${data.imported} new events from ${calendarSource === "GOOGLE" ? "Google" : "Apple"} Calendar`)
        await fetchCalendarEvents()
      } else {
        setSyncResult(data.error || "Failed to sync")
      }
    } catch {
      setSyncResult("Failed to connect. Check the URL and try again.")
    }
    setSyncing(false)
  }

  const handleSyncAll = async () => {
    setSyncing(true)
    setSyncResult(null)
    try {
      const res = await fetch("/api/ea/calendar/sync-all", { method: "POST" })
      const data = await res.json()
      if (res.ok) {
        setSyncResult(`Synced ${data.synced} new events across ${data.members?.length || 0} calendars`)
        await fetchCalendarEvents()
        await fetchTeamMembers()
      } else {
        setSyncResult(data.error || "Failed to sync")
      }
    } catch {
      setSyncResult("Sync failed. Please try again.")
    }
    setSyncing(false)
  }

  const handleDisconnectCalendar = async (memberId: string) => {
    try {
      await fetch("/api/team-members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: memberId, calendarUrl: "", calendarSource: "", calendarSyncedAt: "" }),
      })
      await fetchTeamMembers()
    } catch { /* silent */ }
  }

  const getEventsForDay = (date: Date) => calendarEvents.filter((e) => isSameDay(new Date(e.date), date))
  const today = new Date()

  // Month view grid
  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const calStart = startOfWeek(monthStart)
  const calEnd = endOfWeek(monthEnd)
  const mDays: Date[] = []
  let d = calStart
  while (d <= calEnd) { mDays.push(d); d = addDays(d, 1) }
  const weeks: Date[][] = []
  for (let i = 0; i < mDays.length; i += 7) weeks.push(mDays.slice(i, i + 7))

  // Week view
  const weekStart = startOfWeek(selectedDay)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const navigatePrev = () => {
    if (calendarView === "month") setCurrentMonth(subMonths(currentMonth, 1))
    else if (calendarView === "week") setSelectedDay(addDays(selectedDay, -7))
    else setSelectedDay(addDays(selectedDay, -1))
  }
  const navigateNext = () => {
    if (calendarView === "month") setCurrentMonth(addMonths(currentMonth, 1))
    else if (calendarView === "week") setSelectedDay(addDays(selectedDay, 7))
    else setSelectedDay(addDays(selectedDay, 1))
  }
  const navigateLabel = () => {
    if (calendarView === "month") return format(currentMonth, "MMMM yyyy")
    if (calendarView === "week") return `${format(weekStart, "MMM d")} — ${format(addDays(weekStart, 6), "MMM d, yyyy")}`
    return format(selectedDay, "EEEE, MMMM d, yyyy")
  }

  const twoWeeksFromNow = addWeeks(today, 2)
  const upcomingEvents = calendarEvents
    .filter((e) => { const ed = new Date(e.date); return isAfter(ed, startOfDay(today)) && isBefore(ed, twoWeeksFromNow) })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const openAddEvent = (date: Date, time?: string) => {
    setSelectedDate(date)
    setNewEvent({ title: "", time: time || "", endTime: "", location: "", description: "", type: "EVENT" })
    setShowAddEvent(true)
  }

  const parseEventHour = (e: CalendarEvent): number | null => {
    if (!e.time) return null
    const match = e.time.match(/(\d+):(\d+)\s*(AM|PM)/i)
    if (!match) return null
    let h = parseInt(match[1])
    if (match[3].toUpperCase() === "PM" && h !== 12) h += 12
    if (match[3].toUpperCase() === "AM" && h === 12) h = 0
    return h
  }

  if (loading) {
    return (<div className="flex items-center justify-center py-20"><div className="h-6 w-6 border-2 border-black border-t-transparent rounded-full animate-spin" /></div>)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-[#717e92]">{upcomingEvents.length} upcoming event{upcomingEvents.length !== 1 ? "s" : ""}</p>
        <div className="flex items-center gap-2">
          {teamMembers.some((m) => m.calendarUrl) && (
            <button onClick={handleSyncAll} disabled={syncing} className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors disabled:opacity-40"><RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />Sync All</button>
          )}
          <button onClick={() => { setShowCalendarConnect(true); setSyncResult(null); setCalendarUrl(""); setSyncForMemberId("") }} className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors"><Link2 className="h-4 w-4" />Connect Calendar</button>
        </div>
      </div>

      {/* Connected Calendars — collapsible */}
      <div className="mb-6 border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
        <button onClick={() => setShowConnectedCalendars(!showConnectedCalendars)} className="w-full flex items-center justify-between px-5 py-3 hover:bg-[#F9FAFB] transition-colors">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#717e92]" />
            <h3 className="text-xs font-bold text-[#717e92] uppercase tracking-wide">Connected Calendars</h3>
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">{teamMembers.filter((m) => m.calendarUrl).length}/{teamMembers.length}</span>
          </div>
          <ChevronDown className={cn("h-4 w-4 text-[#717e92] transition-transform", showConnectedCalendars && "rotate-180")} />
        </button>
        {showConnectedCalendars && (
          <div className="divide-y divide-[#E4E7EC] border-t border-[#E4E7EC]">
            {teamMembers.map((member) => (
              <div key={member.id} className="flex items-center gap-3 px-5 py-3">
                <div className={cn("h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold text-white", member.calendarUrl ? getPersonColor(member.id) : "bg-[#E4E7EC] text-[#717e92]")}>{member.initials}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-black">{member.name}</p>
                  {member.role && <p className="text-[11px] text-[#717e92]">{member.role}</p>}
                </div>
                {member.calendarUrl ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-green-700 bg-green-50 px-2.5 py-1 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      {member.calendarSource === "APPLE" ? "Apple" : "Google"}
                    </span>
                    {member.calendarSyncedAt && <span className="text-[10px] text-[#717e92]">Last synced {format(new Date(member.calendarSyncedAt), "MMM d, h:mm a")}</span>}
                    <button onClick={() => handleDisconnectCalendar(member.id)} className="text-[10px] text-[#717e92] hover:text-red-500 transition-colors">Disconnect</button>
                  </div>
                ) : (
                  <button onClick={() => { setSyncForMemberId(member.id); setCalendarUrl(""); setSyncResult(null); setShowCalendarConnect(true) }} className="text-xs font-medium text-[#717e92] hover:text-black transition-colors flex items-center gap-1"><Link2 className="h-3.5 w-3.5" />Connect</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Events Summary */}
      {upcomingEvents.length > 0 && (
        <div className="mb-6 border border-blue-200 rounded-xl bg-blue-50/50 p-5">
          <div className="flex items-center gap-2 mb-3"><Sparkles className="h-4 w-4 text-blue-600" /><h3 className="text-xs font-bold text-blue-700 uppercase tracking-wide">Upcoming Events — Next 2 Weeks</h3></div>
          <div className="space-y-2">
            {upcomingEvents.slice(0, 8).map((event) => (
              <div key={event.id} className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getEventColor(event.type).split(" ")[0]}`} />
                <span className="text-sm font-medium text-black">{event.title}</span>
                <span className="text-xs text-[#717e92]">{format(new Date(event.date), "EEE, MMM d")}{event.time && ` at ${event.time}`}</span>
                {event.location && <span className="text-xs text-[#717e92] flex items-center gap-1"><MapPin className="h-3 w-3" />{event.location}</span>}
                {event.source !== "MANUAL" && event.source !== "TICKET" && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">{event.source}</span>}
              </div>
            ))}
            {upcomingEvents.length > 8 && <p className="text-xs text-[#717e92]">+{upcomingEvents.length - 8} more events</p>}
          </div>
        </div>
      )}

      {/* Calendar */}
      <div className="mb-6">
        <div className="border border-[#E4E7EC] rounded-xl bg-white">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#E4E7EC]">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold text-black uppercase tracking-wide">Calendar</h2>
              <div className="flex rounded-lg border border-[#E4E7EC] overflow-hidden">
                {(["day", "week", "month"] as CalendarView[]).map((v) => (
                  <button key={v} onClick={() => setCalendarView(v)} className={cn("px-3 py-1 text-[11px] font-semibold uppercase tracking-wide transition-colors", calendarView === v ? "bg-black text-white" : "bg-white text-[#717e92] hover:bg-[#F3F3F3]")}>{v}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => { setSelectedDay(new Date()); setCurrentMonth(new Date()) }} className="px-2.5 py-1 rounded-lg border border-[#E4E7EC] text-[11px] font-semibold text-[#717e92] hover:bg-[#F3F3F3] transition-colors">Today</button>
              <button onClick={navigatePrev} className="p-1.5 rounded-lg hover:bg-[#F3F3F3] text-[#717e92] transition-colors"><ChevronLeft className="h-4 w-4" /></button>
              <span className="text-sm font-semibold text-black min-w-[180px] text-center">{navigateLabel()}</span>
              <button onClick={navigateNext} className="p-1.5 rounded-lg hover:bg-[#F3F3F3] text-[#717e92] transition-colors"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>

          {/* People filter bar — shared across all views */}
          <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[#E4E7EC] bg-[#FAFAFA]">
            <button onClick={() => setShowPeoplePicker(!showPeoplePicker)} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors", selectedPeople.length > 1 ? "border-black bg-black text-white" : "border-[#E4E7EC] bg-white text-[#717e92] hover:bg-[#F3F3F3]")}><Users className="h-3.5 w-3.5" />{selectedPeople.length > 1 ? `+ ${selectedPeople.length - 1} other${selectedPeople.length > 2 ? "s" : ""}` : "Add people"}</button>
            {selectedPeople.length > 0 && (
              <>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedPeople.map((pid) => {
                    const member = teamMembers.find((m) => m.id === pid)
                    if (!member) return null
                    const isYou = pid === currentUser?.id
                    return (
                      <span key={pid} className="flex items-center gap-1.5 rounded-full bg-white border border-[#E4E7EC] px-2.5 py-1 text-xs font-medium text-black">
                        <span className={`w-2 h-2 rounded-full ${getPersonColor(pid)}`} />
                        {isYou ? "You" : member.name.split(" ")[0]}
                        {!isYou && <button onClick={() => togglePerson(pid)} className="text-[#717e92] hover:text-red-500 ml-0.5"><X className="h-3 w-3" /></button>}
                      </span>
                    )
                  })}
                </div>
                {selectedPeople.length > 1 && <button onClick={() => setSelectedPeople(currentUser ? [currentUser.id] : [])} className="text-[11px] text-[#717e92] hover:text-black transition-colors ml-1">Just me</button>}
              </>
            )}
          </div>
          {showPeoplePicker && (
            <div className="border-b border-[#E4E7EC] bg-white px-5 py-3">
              <p className="text-xs font-semibold text-[#717e92] uppercase tracking-wide mb-2">Add a teammate&apos;s calendar</p>
              <div className="flex flex-wrap gap-2">
                {teamMembers.filter((m) => m.id !== currentUser?.id).map((member) => {
                  const isSelected = selectedPeople.includes(member.id)
                  return (
                    <button key={member.id} onClick={() => togglePerson(member.id)} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors", isSelected ? "border-black bg-black/5" : "border-[#E4E7EC] bg-white hover:bg-[#F3F3F3]")}>
                      <span className={cn("w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0", isSelected ? getPersonColor(member.id) : "bg-[#E4E7EC] text-[#717e92]")}>{member.initials}</span>
                      <span className="text-black">{member.name}</span>
                      {member.role && <span className="text-[#717e92]">· {member.role}</span>}
                      {member.calendarUrl && <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" title="Calendar connected" />}
                    </button>
                  )
                })}
              </div>
              <button onClick={() => setShowPeoplePicker(false)} className="mt-2 text-xs text-[#717e92] hover:text-black transition-colors">Done</button>
            </div>
          )}

          {/* MONTH VIEW */}
          {calendarView === "month" && (
            <>
              <div className="grid grid-cols-7 border-b border-[#E4E7EC]">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dd) => (<div key={dd} className="px-2 py-2 text-center text-[11px] font-semibold text-[#717e92] uppercase tracking-wide">{dd}</div>))}
              </div>
              <div>
                {weeks.map((week, wi) => (
                  <div key={wi} className="grid grid-cols-7 border-b border-[#E4E7EC] last:border-b-0">
                    {week.map((dd, di) => {
                      const dayEvents = getFilteredEventsForDay(dd)
                      const isToday = isSameDay(dd, today)
                      const isCurMonth = isSameMonth(dd, currentMonth)
                      return (
                        <div key={di} className={`min-h-[90px] p-1.5 border-r border-[#E4E7EC] last:border-r-0 cursor-pointer hover:bg-[#F9FAFB] transition-colors ${!isCurMonth ? "bg-[#FAFAFA]" : ""}`} onClick={() => openAddEvent(dd)}>
                          <div className="mb-1"><span className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-black text-white" : isCurMonth ? "text-black" : "text-[#717e92]/40"}`}>{format(dd, "d")}</span></div>
                          <div className="space-y-0.5">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <div key={ev.id} className={`group relative text-[10px] font-medium px-1.5 py-0.5 rounded truncate flex items-center gap-1 ${getEventColor(ev.type)}`} onClick={(e) => e.stopPropagation()}>
                                {ev.createdBy && <span className={`w-3.5 h-3.5 rounded-full flex-shrink-0 flex items-center justify-center text-[7px] font-bold text-white ${getPersonColor(ev.createdBy.id)}`}>{ev.createdBy.initials}</span>}
                                <span className="truncate">{ev.time && <span className="mr-0.5">{ev.time}</span>}{ev.title}</span>
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteEvent(ev.id) }} className="absolute right-0.5 top-0.5 hidden group-hover:block"><Trash2 className="h-2.5 w-2.5" /></button>
                              </div>
                            ))}
                            {dayEvents.length > 3 && <p className="text-[10px] text-[#717e92] px-1">+{dayEvents.length - 3} more</p>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* WEEK VIEW */}
          {calendarView === "week" && (
            <>
              <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-[#E4E7EC]">
                <div className="px-2 py-2" />
                {weekDays.map((dd) => (
                  <div key={dd.toISOString()} className={cn("px-2 py-2 text-center border-l border-[#E4E7EC]", isSameDay(dd, today) && "bg-black/5")}>
                    <div className="text-[11px] font-semibold text-[#717e92] uppercase">{format(dd, "EEE")}</div>
                    <div className={cn("text-sm font-bold mt-0.5", isSameDay(dd, today) ? "text-white bg-black w-7 h-7 rounded-full flex items-center justify-center mx-auto" : "text-black")}>{format(dd, "d")}</div>
                  </div>
                ))}
              </div>
              <div className="max-h-[600px] overflow-y-auto">
                {HOURS.map((hour) => (
                  <div key={hour} className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-[#E4E7EC] last:border-b-0">
                    <div className="px-2 py-3 text-[11px] text-[#717e92] text-right pr-3">{hour <= 12 ? `${hour} AM` : `${hour - 12} PM`}</div>
                    {weekDays.map((dd) => {
                      const hourEvents = getFilteredEventsForDay(dd).filter((e) => { const h = parseEventHour(e); return h !== null ? h === hour : hour === 9 })
                      return (
                        <div key={dd.toISOString()} className={cn("border-l border-[#E4E7EC] min-h-[48px] p-0.5 cursor-pointer hover:bg-[#F9FAFB] transition-colors", isSameDay(dd, today) && "bg-black/[0.02]")} onClick={() => openAddEvent(dd, `${hour <= 12 ? hour : hour - 12}:00 ${hour < 12 ? "AM" : "PM"}`)}>
                          {hourEvents.map((ev) => (
                            <div key={ev.id} className={`text-[10px] font-medium px-1.5 py-1 rounded mb-0.5 flex items-center gap-1 ${getEventColor(ev.type)}`}>
                              {ev.createdBy && <span className={`w-3.5 h-3.5 rounded-full flex-shrink-0 flex items-center justify-center text-[7px] font-bold text-white ${getPersonColor(ev.createdBy.id)}`}>{ev.createdBy.initials}</span>}
                              <span className="truncate">{ev.title}</span>
                            </div>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* DAY VIEW — multi-person columns */}
          {calendarView === "day" && (
            <>
              <div className="max-h-[600px] overflow-y-auto">
                {selectedPeople.length > 0 ? (
                  /* Multi-person columns */
                  <>
                    <div className={`grid border-b border-[#E4E7EC]`} style={{ gridTemplateColumns: `70px repeat(${selectedPeople.length}, 1fr)` }}>
                      <div className="px-2 py-2" />
                      {selectedPeople.map((pid, idx) => {
                        const member = teamMembers.find((m) => m.id === pid)
                        if (!member) return null
                        return (
                          <div key={pid} className="px-3 py-2 border-l border-[#E4E7EC] text-center">
                            <div className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[10px] font-bold text-white mb-1 ${PERSON_COLORS[idx % PERSON_COLORS.length]}`}>{member.initials}</div>
                            <div className="text-xs font-semibold text-black">{member.name.split(" ")[0]}</div>
                            {member.role && <div className="text-[10px] text-[#717e92]">{member.role}</div>}
                          </div>
                        )
                      })}
                    </div>
                    {HOURS.map((hour) => (
                      <div key={hour} className="border-b border-[#E4E7EC] last:border-b-0" style={{ display: "grid", gridTemplateColumns: `70px repeat(${selectedPeople.length}, 1fr)` }}>
                        <div className="px-2 py-3 text-[11px] text-[#717e92] text-right pr-3 border-r border-[#E4E7EC]">{hour <= 12 ? `${hour} AM` : `${hour - 12} PM`}</div>
                        {selectedPeople.map((pid, idx) => {
                          const personEvents = getEventsForDayAndPerson(selectedDay, pid).filter((e) => { const h = parseEventHour(e); return h !== null ? h === hour : hour === 9 })
                          return (
                            <div key={pid} className="border-l border-[#E4E7EC] first:border-l-0 min-h-[56px] p-1 cursor-pointer hover:bg-[#F9FAFB] transition-colors" onClick={() => openAddEvent(selectedDay, `${hour <= 12 ? hour : hour - 12}:00 ${hour < 12 ? "AM" : "PM"}`)}>
                              {personEvents.map((ev) => (
                                <div key={ev.id} className={`group relative text-[10px] font-medium px-2 py-1.5 rounded-lg mb-0.5 border-l-2 ${PERSON_COLORS[idx % PERSON_COLORS.length].replace("bg-", "border-")} bg-white shadow-sm`} onClick={(e) => e.stopPropagation()}>
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-black truncate">{ev.title}</span>
                                    <button onClick={(e) => { e.stopPropagation(); handleDeleteEvent(ev.id) }} className="hidden group-hover:block flex-shrink-0 ml-1"><Trash2 className="h-2.5 w-2.5 text-[#717e92]" /></button>
                                  </div>
                                  {ev.time && <div className="text-[#717e92]">{ev.time}{ev.endTime && ` — ${ev.endTime}`}</div>}
                                  {ev.location && <div className="text-[#717e92] flex items-center gap-0.5 mt-0.5"><MapPin className="h-2.5 w-2.5" />{ev.location}</div>}
                                </div>
                              ))}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </>
                ) : (
                  /* Single-person / all events day view */
                  HOURS.map((hour) => {
                    const hourEvents = getEventsForDay(selectedDay).filter((e) => { const h = parseEventHour(e); return h !== null ? h === hour : hour === 9 })
                    return (
                      <div key={hour} className="flex border-b border-[#E4E7EC] last:border-b-0 cursor-pointer hover:bg-[#F9FAFB] transition-colors" onClick={() => openAddEvent(selectedDay, `${hour <= 12 ? hour : hour - 12}:00 ${hour < 12 ? "AM" : "PM"}`)}>
                        <div className="w-[70px] flex-shrink-0 px-3 py-4 text-[11px] text-[#717e92] text-right border-r border-[#E4E7EC]">{hour <= 12 ? `${hour} AM` : `${hour - 12} PM`}</div>
                        <div className="flex-1 p-1.5 min-h-[56px]">
                          {hourEvents.map((ev) => (
                            <div key={ev.id} className={`group relative text-xs font-medium px-3 py-2 rounded-lg mb-1 ${getEventColor(ev.type)}`} onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-between">
                                <div><span className="font-semibold">{ev.title}</span>{ev.time && <span className="ml-2 opacity-75">{ev.time}{ev.endTime && ` — ${ev.endTime}`}</span>}</div>
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteEvent(ev.id) }} className="hidden group-hover:block"><Trash2 className="h-3 w-3" /></button>
                              </div>
                              {ev.location && <div className="flex items-center gap-1 mt-1 opacity-75"><MapPin className="h-3 w-3" />{ev.location}</div>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}

          {/* Legend */}
          <div className="flex items-center gap-4 px-5 py-3 border-t border-[#E4E7EC]">
            {EVENT_TYPES.map((type) => (<div key={type.value} className="flex items-center gap-1.5"><div className={`w-2.5 h-2.5 rounded-sm ${type.color.split(" ")[0]}`} /><span className="text-[11px] text-[#717e92]">{type.label}</span></div>))}
          </div>
        </div>
      </div>

      {/* Add Calendar Event Modal */}
      {showAddEvent && selectedDate && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddEvent(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-3">
                <div><h2 className="text-sm font-semibold text-black">Add Event</h2><p className="text-xs text-[#717e92]">{format(selectedDate, "EEEE, MMMM d, yyyy")}</p></div>
                <button onClick={() => setShowAddEvent(false)} className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"><X className="h-4 w-4" /></button>
              </div>
              <div className="p-5 space-y-3">
                <div><label className="text-xs font-medium text-[#717e92] mb-1 block">Title *</label><input type="text" value={newEvent.title} onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })} placeholder="e.g. Board meeting" required autoFocus className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs font-medium text-[#717e92] mb-1 block">Start Time</label><input type="text" value={newEvent.time} onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })} placeholder="e.g. 2:00 PM" className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors" /></div>
                  <div><label className="text-xs font-medium text-[#717e92] mb-1 block">End Time</label><input type="text" value={newEvent.endTime} onChange={(e) => setNewEvent({ ...newEvent, endTime: e.target.value })} placeholder="e.g. 3:30 PM" className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors" /></div>
                </div>
                <div><label className="text-xs font-medium text-[#717e92] mb-1 block">Location</label><input type="text" value={newEvent.location} onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })} placeholder="e.g. 20VC Office" className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors" /></div>
                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1 block">Type</label>
                  <div className="flex gap-2 flex-wrap">{EVENT_TYPES.map((type) => (<button key={type.value} type="button" onClick={() => setNewEvent({ ...newEvent, type: type.value })} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${newEvent.type === type.value ? type.color : "bg-[#F3F3F3] text-[#717e92] hover:bg-[#E4E7EC]"}`}>{type.label}</button>))}</div>
                </div>
                <div><label className="text-xs font-medium text-[#717e92] mb-1 block">Notes</label><textarea value={newEvent.description} onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })} placeholder="Any additional details..." className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors resize-none h-16" /></div>
                <div className="flex justify-end gap-3 pt-1">
                  <button type="button" onClick={() => setShowAddEvent(false)} className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors">Cancel</button>
                  <button onClick={handleAddEvent} disabled={!newEvent.title.trim()} className="rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40">Add Event</button>
                </div>
              </div>
              {getEventsForDay(selectedDate).length > 0 && (
                <div className="border-t border-[#E4E7EC] px-5 py-3">
                  <p className="text-xs font-semibold text-[#717e92] uppercase tracking-wide mb-2">Events this day</p>
                  <div className="space-y-1.5">
                    {getEventsForDay(selectedDate).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between rounded-lg bg-[#F9FAFB] px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0"><div className={`w-2 h-2 rounded-full flex-shrink-0 ${getEventColor(ev.type).split(" ")[0]}`} /><span className="text-xs font-medium text-black truncate">{ev.title}</span>{ev.time && <span className="text-[10px] text-[#717e92] flex-shrink-0">{ev.time}</span>}</div>
                        <button onClick={() => handleDeleteEvent(ev.id)} className="text-[#717e92] hover:text-red-500 transition-colors flex-shrink-0 ml-2"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Connect Calendar Modal */}
      {showCalendarConnect && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowCalendarConnect(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <div><h2 className="text-base font-semibold text-black">Connect Calendar</h2><p className="text-xs text-[#717e92]">Paste your calendar subscription URL to sync events live</p></div>
                <button onClick={() => setShowCalendarConnect(false)} className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"><X className="h-4 w-4" /></button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-2 block">Calendar Source</label>
                  <div className="flex gap-2">
                    <button onClick={() => setCalendarSource("GOOGLE")} className={cn("flex-1 flex items-center gap-3 rounded-xl border p-3 transition-colors", calendarSource === "GOOGLE" ? "border-blue-400 bg-blue-50" : "border-[#E4E7EC] hover:bg-[#F9FAFB]")}>
                      <div className="h-8 w-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0"><svg className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M17.5 12.5H12.5V17.5H11.5V12.5H6.5V11.5H11.5V6.5H12.5V11.5H17.5V12.5Z" fill="#4285F4"/></svg></div>
                      <p className="text-sm font-semibold text-black">Google</p>
                    </button>
                    <button onClick={() => setCalendarSource("APPLE")} className={cn("flex-1 flex items-center gap-3 rounded-xl border p-3 transition-colors", calendarSource === "APPLE" ? "border-gray-400 bg-gray-50" : "border-[#E4E7EC] hover:bg-[#F9FAFB]")}>
                      <div className="h-8 w-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0"><svg className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M12 6a1 1 0 011 1v4.586l2.707 2.707a1 1 0 01-1.414 1.414l-3-3A1 1 0 0111 12V7a1 1 0 011-1z" fill="#333"/></svg></div>
                      <p className="text-sm font-semibold text-black">Apple</p>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1.5 block">Assign to Team Member <span className="text-red-400">*</span></label>
                  <select value={syncForMemberId} onChange={(e) => setSyncForMemberId(e.target.value)} className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors">
                    <option value="">Select a person...</option>
                    {teamMembers.map((m) => (<option key={m.id} value={m.id}>{m.name}{m.role ? ` — ${m.role}` : ""}</option>))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[#717e92] mb-1.5 block">Calendar URL <span className="text-red-400">*</span></label>
                  <input type="url" value={calendarUrl} onChange={(e) => setCalendarUrl(e.target.value)} placeholder={calendarSource === "GOOGLE" ? "https://calendar.google.com/calendar/ical/...basic.ics" : "webcal://p##-caldav.icloud.com/..."} className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors" />
                </div>
                <div className="rounded-lg bg-[#F9FAFB] border border-[#E4E7EC] p-3">
                  {calendarSource === "GOOGLE" ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-black">How to get your Google Calendar URL:</p>
                      <ol className="text-[11px] text-[#717e92] space-y-1 list-decimal list-inside">
                        <li>Open Google Calendar in your browser</li>
                        <li>Click the three dots next to your calendar name</li>
                        <li>Select &quot;Settings and sharing&quot;</li>
                        <li>Scroll to &quot;Secret address in iCal format&quot;</li>
                        <li>Copy the URL and paste it above</li>
                      </ol>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-black">How to get your Apple Calendar URL:</p>
                      <ol className="text-[11px] text-[#717e92] space-y-1 list-decimal list-inside">
                        <li>Open Calendar on your Mac</li>
                        <li>Right-click on the calendar in the sidebar</li>
                        <li>Select &quot;Share Calendar...&quot;</li>
                        <li>Check &quot;Public Calendar&quot; and copy the URL</li>
                        <li>Paste the webcal:// URL above</li>
                      </ol>
                    </div>
                  )}
                </div>
                {syncResult && (
                  <div className={cn("rounded-lg px-4 py-3 text-sm font-medium", syncResult.includes("Failed") || syncResult.includes("Could not") || syncResult.includes("does not") ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700")}>{syncResult}</div>
                )}
                <div className="flex justify-end gap-3 pt-1">
                  <button onClick={() => setShowCalendarConnect(false)} className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors">Cancel</button>
                  <button onClick={handleSyncCalendar} disabled={!calendarUrl.trim() || !syncForMemberId || syncing} className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40"><RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />{syncing ? "Syncing..." : "Sync Calendar"}</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
