"use client"

import { useState, useEffect, useCallback } from "react"
import { format, startOfWeek, isAfter } from "date-fns"
import {
  CheckCircle2, Circle, Bell, Plus, X, Calendar,
  Send, Inbox, Users, RefreshCw, Target, Pencil, Trash2, Check
} from "lucide-react"
import { useTeamMember } from "@/lib/TeamMemberContext"
import { cn } from "@/lib/utils"

interface TaskPerson {
  id: string
  name: string
  initials: string
}

interface Task {
  id: string
  title: string
  description: string | null
  assignedToId: string
  assignedTo: TaskPerson
  createdById: string
  createdBy: TaskPerson
  type: string
  dueDate: string | null
  completed: boolean
  createdAt: string
  updatedAt: string
}

interface Notification {
  id: string
  message: string
  taskId: string | null
  read: boolean
  createdAt: string
}

interface QuarterlyTarget {
  id: string
  title: string
  target: number
  current: number
  unit: string
  quarter: string
  team: string
}

export default function TasksPage() {
  const { currentUser, members } = useTeamMember()
  const [assignedTasks, setAssignedTasks] = useState<Task[]>([])
  const [sentTasks, setSentTasks] = useState<Task[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [activeTab, setActiveTab] = useState<"todo" | "sent" | "notifications">("todo")
  const [showAddModal, setShowAddModal] = useState(false)
  const [newTask, setNewTask] = useState({ title: "", description: "", assignedToId: "", dueDate: "" })
  const [quoteIndex, setQuoteIndex] = useState(() => new Date().getDate() % 25)

  // Quarterly targets
  const [targets, setTargets] = useState<QuarterlyTarget[]>([])
  const [editingTarget, setEditingTarget] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")
  const [showAddTarget, setShowAddTarget] = useState(false)
  const [newTarget, setNewTarget] = useState({ title: "", target: "", unit: "", team: "All" })

  const currentQuarter = (() => {
    const now = new Date()
    return `Q${Math.ceil((now.getMonth() + 1) / 3)} ${now.getFullYear()}`
  })()

  const fetchTargets = useCallback(async () => {
    try {
      const res = await fetch("/api/quarterly-targets")
      if (res.ok) setTargets(await res.json())
    } catch { /* silent */ }
  }, [])

  const updateTargetProgress = async (id: string, current: number) => {
    try {
      await fetch("/api/quarterly-targets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, current }),
      })
      setTargets((prev) => prev.map((t) => t.id === id ? { ...t, current } : t))
    } catch { /* silent */ }
    setEditingTarget(null)
  }

  const addTarget = async () => {
    if (!newTarget.title.trim() || !newTarget.target) return
    try {
      const res = await fetch("/api/quarterly-targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newTarget, quarter: currentQuarter }),
      })
      if (res.ok) {
        await fetchTargets()
        setShowAddTarget(false)
        setNewTarget({ title: "", target: "", unit: "", team: "All" })
      }
    } catch { /* silent */ }
  }

  const deleteTarget = async (id: string) => {
    try {
      await fetch(`/api/quarterly-targets?id=${id}`, { method: "DELETE" })
      setTargets((prev) => prev.filter((t) => t.id !== id))
    } catch { /* silent */ }
  }

  const fetchTasks = useCallback(async () => {
    if (!currentUser) return
    try {
      const res = await fetch(`/api/tasks?userId=${currentUser.id}`)
      if (res.ok) {
        const data = await res.json()
        setAssignedTasks(data.assignedTasks)
        setSentTasks(data.sentTasks)
      }
    } catch (err) {
      console.error("Failed to fetch tasks:", err)
    }
  }, [currentUser])

  const fetchNotifications = useCallback(async () => {
    if (!currentUser) return
    try {
      const res = await fetch(`/api/notifications?userId=${currentUser.id}`)
      if (res.ok) {
        setNotifications(await res.json())
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err)
    }
  }, [currentUser])

  useEffect(() => {
    fetchTasks()
    fetchNotifications()
    fetchTargets()
  }, [fetchTasks, fetchNotifications, fetchTargets])

  const toggleTask = async (taskId: string, completed: boolean) => {
    if (!currentUser) return
    try {
      await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: taskId, completed, currentUserId: currentUser.id }),
      })
      fetchTasks()
      // Refresh notifications after a short delay (for the recipient)
      setTimeout(fetchNotifications, 500)
    } catch (err) {
      console.error("Failed to toggle task:", err)
    }
  }

  const markAllRead = async () => {
    if (!currentUser) return
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true, userId: currentUser.id }),
      })
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } catch (err) {
      console.error("Failed to mark read:", err)
    }
  }

  const markRead = async (id: string) => {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      })
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n))
    } catch (err) {
      console.error("Failed to mark read:", err)
    }
  }

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser || !newTask.title.trim() || !newTask.assignedToId) return
    try {
      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTask.title.trim(),
          description: newTask.description.trim() || null,
          assignedToId: newTask.assignedToId,
          createdById: currentUser.id,
          dueDate: newTask.dueDate || null,
        }),
      })
      setShowAddModal(false)
      setNewTask({ title: "", description: "", assignedToId: "", dueDate: "" })
      fetchTasks()
    } catch (err) {
      console.error("Failed to create task:", err)
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const completedThisWeekTodo = assignedTasks.filter((t) => t.completed && isAfter(new Date(t.updatedAt), weekStart))
  const pendingTodo = assignedTasks.filter((t) => !t.completed)
  const completedTodo = assignedTasks.filter((t) => t.completed && !isAfter(new Date(t.updatedAt), weekStart))
  const completedThisWeekSent = sentTasks.filter((t) => t.completed && isAfter(new Date(t.updatedAt), weekStart))
  const pendingSent = sentTasks.filter((t) => !t.completed)
  const completedSent = sentTasks.filter((t) => t.completed && !isAfter(new Date(t.updatedAt), weekStart))

  const renderTask = (task: Task, isSentView: boolean) => (
    <div key={task.id} className={cn("flex items-start gap-3 px-4 py-3 border-b border-[#E4E7EC] hover:bg-[#F3F3F3]/50 transition-colors", task.completed && "opacity-60")}>
      <button
        onClick={() => toggleTask(task.id, !task.completed)}
        className="mt-0.5 flex-shrink-0"
      >
        {task.completed ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
        ) : (
          <Circle className="h-5 w-5 text-[#717e92] hover:text-black transition-colors" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm text-black", task.completed && "line-through")}>{task.title}</p>
        {task.description && (
          <p className="text-xs text-[#717e92] mt-0.5">{task.description}</p>
        )}
        <div className="flex items-center gap-3 mt-1.5">
          <span className="text-[11px] text-[#717e92]">
            {isSentView ? `To: ${task.assignedTo.name}` : `From: ${task.createdBy.name}`}
          </span>
          {task.dueDate && (
            <span className={cn(
              "text-[11px]",
              new Date(task.dueDate) < new Date() && !task.completed ? "text-red-500 font-medium" : "text-[#717e92]"
            )}>
              Due {format(new Date(task.dueDate), "MMM d")}
            </span>
          )}
          {task.type !== "GENERAL" && (
            <span className="text-[10px] font-medium text-[#717e92] bg-[#F3F3F3] rounded px-1.5 py-0.5">{task.type}</span>
          )}
        </div>
      </div>
    </div>
  )

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 border-2 border-black/20 border-t-black rounded-full animate-spin" />
      </div>
    )
  }

  const QUOTES = [
    { text: "Stay hungry, stay foolish.", author: "Steve Jobs", role: "Co-founder of Apple" },
    { text: "Move fast and break things. Unless you are breaking stuff, you are not moving fast enough.", author: "Mark Zuckerberg", role: "Founder & CEO of Meta" },
    { text: "The biggest risk is not taking any risk.", author: "Mark Zuckerberg", role: "Founder & CEO of Meta" },
    { text: "Your most unhappy customers are your greatest source of learning.", author: "Bill Gates", role: "Co-founder of Microsoft" },
    { text: "If you're not embarrassed by the first version of your product, you've launched too late.", author: "Reid Hoffman", role: "Co-founder of LinkedIn, Partner at Greylock" },
    { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney", role: "Founder of The Walt Disney Company" },
    { text: "Chase the vision, not the money; the money will end up following you.", author: "Tony Hsieh", role: "Founder & CEO of Zappos" },
    { text: "Don't worry about failure; you only have to be right once.", author: "Drew Houston", role: "Co-founder & CEO of Dropbox" },
    { text: "The secret to successful hiring is this: look for the people who want to change the world.", author: "Marc Benioff", role: "Founder & CEO of Salesforce" },
    { text: "Make every detail perfect and limit the number of details to perfect.", author: "Jack Dorsey", role: "Co-founder of Twitter & Block" },
    { text: "We look for things that have the potential to change the world.", author: "Michael Moritz", role: "Partner at Sequoia Capital" },
    { text: "The best time to invest is when other people are against you.", author: "Peter Thiel", role: "Co-founder of PayPal, Founders Fund" },
    { text: "Software is eating the world.", author: "Marc Andreessen", role: "Co-founder of Andreessen Horowitz" },
    { text: "The most important thing is to be passionate about what you do.", author: "Jeff Bezos", role: "Founder of Amazon" },
    { text: "What the smartest people do on the weekend is what everyone else will do during the week in ten years.", author: "Chris Dixon", role: "General Partner at Andreessen Horowitz" },
    { text: "Great companies are built on great products.", author: "Elon Musk", role: "Founder of SpaceX & Tesla" },
    { text: "The best venture investments look contrarian and right.", author: "Ben Horowitz", role: "Co-founder of Andreessen Horowitz" },
    { text: "We want to back the best founders building the future.", author: "Alfred Lin", role: "Partner at Sequoia Capital" },
    { text: "In the end, a vision without the ability to execute it is probably a hallucination.", author: "Steve Case", role: "Co-founder of AOL" },
    { text: "Courage is not the absence of fear but the judgment that something else is more important.", author: "Brian Chesky", role: "Co-founder & CEO of Airbnb" },
    { text: "It's fine to celebrate success but it is more important to heed the lessons of failure.", author: "Bill Gates", role: "Co-founder of Microsoft" },
    { text: "Build something 100 people love, not something 1 million people kind of like.", author: "Paul Graham", role: "Co-founder of Y Combinator" },
    { text: "The best founders are relentlessly resourceful.", author: "Paul Graham", role: "Co-founder of Y Combinator" },
    { text: "We don't invest in business plans. We invest in people.", author: "John Doerr", role: "Chairman of Kleiner Perkins" },
    { text: "Risk more than others think is safe. Dream more than others think is practical.", author: "Howard Schultz", role: "Founder of Starbucks" },
  ]
  const quote = QUOTES[quoteIndex % QUOTES.length]
  const refreshQuote = () => {
    let next: number
    do { next = Math.floor(Math.random() * QUOTES.length) } while (next === quoteIndex && QUOTES.length > 1)
    setQuoteIndex(next)
  }

  return (
    <div>
      {/* Quarterly Targets */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-black" />
            <h2 className="text-sm font-semibold text-black">{currentQuarter} Targets</h2>
          </div>
          <button
            onClick={() => setShowAddTarget(!showAddTarget)}
            className="flex items-center gap-1.5 text-xs text-[#717e92] hover:text-black transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Target
          </button>
        </div>

        {showAddTarget && (
          <div className="border border-[#E4E7EC] rounded-xl bg-white p-4 mb-3">
            <div className="grid grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="Target name"
                value={newTarget.title}
                onChange={(e) => setNewTarget({ ...newTarget, title: e.target.value })}
                className="rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
              <input
                type="number"
                placeholder="Goal"
                value={newTarget.target}
                onChange={(e) => setNewTarget({ ...newTarget, target: e.target.value })}
                className="rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
              <input
                type="text"
                placeholder="Unit (e.g. deals)"
                value={newTarget.unit}
                onChange={(e) => setNewTarget({ ...newTarget, unit: e.target.value })}
                className="rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
              />
              <div className="flex gap-2">
                <select
                  value={newTarget.team}
                  onChange={(e) => setNewTarget({ ...newTarget, team: e.target.value })}
                  className="flex-1 rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                >
                  <option value="All">All</option>
                  <option value="Investment Team">Investment</option>
                  <option value="Media">Media</option>
                </select>
                <button
                  onClick={addTarget}
                  className="rounded-lg bg-black px-3 py-2 text-sm text-white hover:bg-black/90 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {targets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {targets.map((t) => {
              const pct = Math.min(Math.round((t.current / t.target) * 100), 100)
              const isComplete = t.current >= t.target
              return (
                <div key={t.id} className="border border-[#E4E7EC] rounded-xl bg-white px-4 py-3 group relative">
                  <button
                    onClick={() => deleteTarget(t.id)}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-[#717e92] hover:text-red-500 transition-all"
                    title="Delete target"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-medium text-[#717e92] truncate pr-4">{t.title}</p>
                    {t.team !== "All" && (
                      <span className="text-[10px] text-[#717e92] bg-[#F3F3F3] rounded px-1.5 py-0.5 flex-shrink-0">{t.team}</span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1 mb-2">
                    {editingTarget === t.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") updateTargetProgress(t.id, parseFloat(editValue) || 0)
                            if (e.key === "Escape") setEditingTarget(null)
                          }}
                          autoFocus
                          className="w-16 rounded border border-[#E4E7EC] px-1.5 py-0.5 text-lg font-semibold text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                        />
                        <button
                          onClick={() => updateTargetProgress(t.id, parseFloat(editValue) || 0)}
                          className="text-emerald-500 hover:text-emerald-600"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingTarget(t.id); setEditValue(String(t.current)) }}
                        className="flex items-center gap-1 group/edit"
                        title="Click to update"
                      >
                        <span className={cn("text-lg font-semibold", isComplete ? "text-emerald-600" : "text-black")}>{t.current}</span>
                        <Pencil className="h-3 w-3 text-[#717e92] opacity-0 group-hover/edit:opacity-100 transition-opacity" />
                      </button>
                    )}
                    <span className="text-sm text-[#717e92]">/ {t.target} {t.unit}</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#F3F3F3] rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all duration-500", isComplete ? "bg-emerald-500" : "bg-black")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className={cn("text-[11px] mt-1", isComplete ? "text-emerald-600 font-medium" : "text-[#717e92]")}>
                    {isComplete ? "Complete!" : `${pct}%`}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Motivational Quote */}
      <div className="mb-6 rounded-xl border border-[#E4E7EC] bg-white px-6 py-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-black italic leading-relaxed">&ldquo;{quote.text}&rdquo;</p>
          <p className="text-xs text-[#717e92] mt-2">&mdash; <span className="font-medium text-black">{quote.author}</span>, {quote.role}</p>
        </div>
        <button onClick={refreshQuote} className="text-[#717e92] hover:text-black transition-colors flex-shrink-0 mt-0.5" title="New quote">
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {/* Tabs */}
          <div className="flex items-center gap-1 bg-[#F3F3F3] rounded-xl p-1">
            <button
              onClick={() => setActiveTab("todo")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                activeTab === "todo" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
              )}
            >
              <Inbox className="h-4 w-4" />
              To Do
              {pendingTodo.length > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-black text-white px-1.5 text-[11px] font-semibold">
                  {pendingTodo.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("sent")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                activeTab === "sent" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
              )}
            >
              <Send className="h-4 w-4" />
              Sent
              {pendingSent.length > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#717e92] text-white px-1.5 text-[11px] font-semibold">
                  {pendingSent.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("notifications")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                activeTab === "notifications" ? "bg-white text-black shadow-sm" : "text-[#717e92] hover:text-black"
              )}
            >
              <Bell className="h-4 w-4" />
              Notifications
              {unreadCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 text-white px-1.5 text-[11px] font-semibold">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <button
          onClick={() => {
            setNewTask({ title: "", description: "", assignedToId: "", dueDate: "" })
            setShowAddModal(true)
          }}
          className="flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Assign Task
        </button>
      </div>

      {/* To Do Tab */}
      {activeTab === "todo" && (
        <div>
          {completedThisWeekTodo.length > 0 && (
            <div className="border border-emerald-200 rounded-xl bg-emerald-50/30 overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-emerald-200">
                <h3 className="text-sm font-semibold text-emerald-700">{completedThisWeekTodo.length} completed this week</h3>
              </div>
              {completedThisWeekTodo.map((t) => renderTask(t, false))}
            </div>
          )}
          {pendingTodo.length > 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-[#E4E7EC]">
                <h3 className="text-sm font-semibold text-black">{pendingTodo.length} pending</h3>
              </div>
              {pendingTodo.map((t) => renderTask(t, false))}
            </div>
          )}
          {completedTodo.length > 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E4E7EC]">
                <h3 className="text-sm font-semibold text-[#717e92]">{completedTodo.length} completed earlier</h3>
              </div>
              {completedTodo.map((t) => renderTask(t, false))}
            </div>
          )}
          {assignedTasks.length === 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
              <Inbox className="h-8 w-8 text-[#717e92] mb-3" />
              <p className="text-sm text-[#717e92]">No tasks assigned to you</p>
            </div>
          )}
        </div>
      )}

      {/* Sent Tab */}
      {activeTab === "sent" && (
        <div>
          {completedThisWeekSent.length > 0 && (
            <div className="border border-emerald-200 rounded-xl bg-emerald-50/30 overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-emerald-200">
                <h3 className="text-sm font-semibold text-emerald-700">{completedThisWeekSent.length} completed this week</h3>
              </div>
              {completedThisWeekSent.map((t) => renderTask(t, true))}
            </div>
          )}
          {pendingSent.length > 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-[#E4E7EC]">
                <h3 className="text-sm font-semibold text-black">{pendingSent.length} in progress</h3>
              </div>
              {pendingSent.map((t) => renderTask(t, true))}
            </div>
          )}
          {completedSent.length > 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E4E7EC]">
                <h3 className="text-sm font-semibold text-[#717e92]">{completedSent.length} completed earlier</h3>
              </div>
              {completedSent.map((t) => renderTask(t, true))}
            </div>
          )}
          {sentTasks.length === 0 && (
            <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
              <Send className="h-8 w-8 text-[#717e92] mb-3" />
              <p className="text-sm text-[#717e92]">No tasks assigned by you yet</p>
            </div>
          )}
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === "notifications" && (
        <div>
          {unreadCount > 0 && (
            <div className="flex justify-end mb-3">
              <button
                onClick={markAllRead}
                className="text-xs text-[#717e92] hover:text-black transition-colors"
              >
                Mark all as read
              </button>
            </div>
          )}
          {notifications.length > 0 ? (
            <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.read && markRead(n.id)}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 border-b border-[#E4E7EC] last:border-b-0 transition-colors cursor-pointer",
                    n.read ? "opacity-60" : "bg-blue-50/30 hover:bg-blue-50/50"
                  )}
                >
                  <Bell className={cn("h-4 w-4 mt-0.5 flex-shrink-0", n.read ? "text-[#717e92]" : "text-blue-500")} />
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-sm", n.read ? "text-[#717e92]" : "text-black font-medium")}>{n.message}</p>
                    <p className="text-[11px] text-[#717e92] mt-1">{format(new Date(n.createdAt), "MMM d 'at' h:mm a")}</p>
                  </div>
                  {!n.read && (
                    <div className="h-2 w-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
              <Bell className="h-8 w-8 text-[#717e92] mb-3" />
              <p className="text-sm text-[#717e92]">No notifications yet</p>
            </div>
          )}
        </div>
      )}

      {/* Add Task Modal */}
      {showAddModal && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
            <div className="bg-white rounded-2xl border border-[#E4E7EC] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <h2 className="text-base font-semibold text-black">Assign Task</h2>
                <button onClick={() => setShowAddModal(false)} className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateTask} className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-medium text-[#717e92] mb-1.5 block">Task Title <span className="text-red-400">*</span></label>
                  <input
                    type="text"
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    placeholder="e.g. Review pitch deck for Acme Corp"
                    required
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-[#717e92] mb-1.5 block">Description</label>
                  <textarea
                    value={newTask.description}
                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                    placeholder="Optional details..."
                    rows={2}
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Assign To <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={newTask.assignedToId}
                      onChange={(e) => setNewTask({ ...newTask, assignedToId: e.target.value })}
                      required
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                    >
                      <option value="">Select person...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={newTask.dueDate}
                      onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowAddModal(false)} className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors">
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors">
                    Assign Task
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
