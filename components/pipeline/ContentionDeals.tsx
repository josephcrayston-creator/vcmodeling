"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import {
  Target, Plus, Trash2, CheckCircle2, Circle, Calendar,
  ChevronDown, ChevronRight
} from "lucide-react"
import { getLogoUrl, formatCurrency } from "@/lib/utils"
import type { CompanyData } from "./CompanyCard"

interface DealTask {
  id: string
  companyId: string
  title: string
  dueDate: string | null
  completed: boolean
  createdAt: string
}

interface ContentionDealsProps {
  companies: CompanyData[]
  onCompanyClick: (company: CompanyData) => void
}

function TaskRow({
  task,
  onToggle,
  onDelete,
}: {
  task: DealTask
  onToggle: () => void
  onDelete: () => void
}) {
  const isOverdue = task.dueDate && !task.completed && new Date(task.dueDate) < new Date()

  return (
    <div className="flex items-center gap-3 py-1.5 group">
      <button onClick={onToggle} className="flex-shrink-0">
        {task.completed ? (
          <CheckCircle2 className="h-4 w-4 text-green-500" />
        ) : (
          <Circle className="h-4 w-4 text-[#717e92] hover:text-black transition-colors" />
        )}
      </button>
      <span className={`text-sm flex-1 ${task.completed ? "line-through text-[#717e92]" : "text-black"}`}>
        {task.title}
      </span>
      {task.dueDate && (
        <span className={`text-[11px] flex items-center gap-1 ${isOverdue ? "text-red-500 font-medium" : "text-[#717e92]"}`}>
          <Calendar className="h-3 w-3" />
          {format(new Date(task.dueDate), "MMM d")}
        </span>
      )}
      <button
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
      >
        <Trash2 className="h-3.5 w-3.5 text-[#717e92] hover:text-red-500 transition-colors" />
      </button>
    </div>
  )
}

function ContentionCard({
  company,
  onClick,
}: {
  company: CompanyData
  onClick: () => void
}) {
  const [tasks, setTasks] = useState<DealTask[]>([])
  const [newTask, setNewTask] = useState("")
  const [newDueDate, setNewDueDate] = useState("")
  const [showAddForm, setShowAddForm] = useState(false)
  const [expanded, setExpanded] = useState(true)

  useEffect(() => {
    fetch(`/api/companies/${company.id}/tasks`)
      .then((res) => res.json())
      .then(setTasks)
      .catch(console.error)
  }, [company.id])

  const addTask = async () => {
    if (!newTask.trim()) return
    try {
      const res = await fetch(`/api/companies/${company.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTask.trim(),
          dueDate: newDueDate || null,
        }),
      })
      if (res.ok) {
        const task = await res.json()
        setTasks((prev) => [...prev, task])
        setNewTask("")
        setNewDueDate("")
        setShowAddForm(false)
      }
    } catch (err) {
      console.error("Failed to add task:", err)
    }
  }

  const toggleTask = async (taskId: string, completed: boolean) => {
    try {
      const res = await fetch(`/api/companies/${company.id}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, completed: !completed }),
      })
      if (res.ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, completed: !completed } : t))
        )
      }
    } catch (err) {
      console.error("Failed to toggle task:", err)
    }
  }

  const deleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/companies/${company.id}/tasks`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      })
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId))
      }
    } catch (err) {
      console.error("Failed to delete task:", err)
    }
  }

  const completedCount = tasks.filter((t) => t.completed).length
  const totalCount = tasks.length

  return (
    <div className="border-b border-[#E4E7EC] last:border-b-0">
      {/* Company header */}
      <div className="flex items-center gap-3 px-5 py-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex-shrink-0"
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[#717e92]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[#717e92]" />
          )}
        </button>

        <div
          className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
          onClick={onClick}
        >
          <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center">
            {company.domain ? (
              <img
                src={getLogoUrl(company.domain)}
                alt={company.name}
                className="h-8 w-8 object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.style.display = "none"
                  target.parentElement!.innerHTML = `<span class="text-[10px] font-bold text-black">${company.name.charAt(0).toUpperCase()}</span>`
                }}
              />
            ) : (
              <span className="text-[10px] font-bold text-black">
                {company.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-black truncate">{company.name}</p>
            <div className="flex items-center gap-2">
              {company.roundName && (
                <p className="text-[11px] text-[#717e92]">{company.roundName}</p>
              )}
              {company.valuation && (
                <p className="text-[11px] text-[#717e92]">{formatCurrency(company.valuation)}</p>
              )}
            </div>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {totalCount > 0 && (
            <span className={`text-[11px] font-medium ${completedCount === totalCount ? "text-green-600" : "text-[#717e92]"}`}>
              {completedCount}/{totalCount}
            </span>
          )}
          <span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-orange-500/10 border-orange-500/30 text-orange-600 whitespace-nowrap">
            In Contention
          </span>
        </div>
      </div>

      {/* Expanded task list */}
      {expanded && (
        <div className="px-5 pb-3 pl-14">
          {tasks.length > 0 && (
            <div className="space-y-0.5 mb-2">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={() => toggleTask(task.id, task.completed)}
                  onDelete={() => deleteTask(task.id)}
                />
              ))}
            </div>
          )}

          {showAddForm ? (
            <div className="flex items-center gap-2 mt-1">
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addTask()
                  if (e.key === "Escape") {
                    setShowAddForm(false)
                    setNewTask("")
                    setNewDueDate("")
                  }
                }}
                placeholder="What needs to be done?"
                autoFocus
                className="flex-1 text-sm bg-white border border-[#E4E7EC] rounded-lg px-2.5 py-1.5 text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30"
              />
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="text-sm bg-white border border-[#E4E7EC] rounded-lg px-2 py-1.5 text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30"
              />
              <button
                onClick={addTask}
                className="text-sm font-medium text-white bg-black rounded-lg px-3 py-1.5 hover:bg-black/90 transition-colors"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setShowAddForm(false)
                  setNewTask("")
                  setNewDueDate("")
                }}
                className="text-sm text-[#717e92] hover:text-black transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-1.5 text-[11px] text-[#717e92] hover:text-black transition-colors mt-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Add task
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function ContentionDeals({ companies, onCompanyClick }: ContentionDealsProps) {
  const contentionDeals = companies
    .filter((c) => c.stage === "CONTENTION")
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

  if (contentionDeals.length === 0) return null

  return (
    <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-[#E4E7EC]">
        <Target className="h-4 w-4 text-orange-500" />
        <h2 className="text-sm font-bold text-black uppercase tracking-wide">Deals in Contention</h2>
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-orange-500/10 px-1.5 text-[11px] font-medium text-orange-600">
          {contentionDeals.length}
        </span>
      </div>

      {contentionDeals.map((company) => (
        <ContentionCard
          key={company.id}
          company={company}
          onClick={() => onCompanyClick(company)}
        />
      ))}
    </div>
  )
}
