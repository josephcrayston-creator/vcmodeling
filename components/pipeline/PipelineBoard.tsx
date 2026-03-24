"use client"

import { useState, useCallback, useEffect } from "react"
import { DragDropContext, type DropResult } from "@hello-pangea/dnd"
import {
  X, Plus, Trash2, Calendar, Target, Mic
} from "lucide-react"
import PipelineColumn from "./PipelineColumn"
import CompanyDrawer from "./CompanyDrawer"
import { PIPELINE_STAGES, STAGE_CONFIG } from "@/lib/utils"
import { useTeamMember } from "@/lib/TeamMemberContext"
import type { CompanyData } from "./CompanyCard"

interface PipelineBoardProps {
  initialCompanies: CompanyData[]
  onCompaniesChange?: (companies: CompanyData[]) => void
}

interface ChecklistItem {
  title: string
  dueDate: string
}

const COLUMN_COLORS: Record<string, string> = {
  INBOX: "column-inbox",
  REVIEWED: "column-reviewed",
  MET: "column-met",
  DUE_DILIGENCE: "column-diligence",
  CONTENTION: "column-contention",
  INVEST: "column-met",
}

export default function PipelineBoard({ initialCompanies, onCompaniesChange }: PipelineBoardProps) {
  const [companies, setCompanies] = useState<CompanyData[]>(initialCompanies)
  const [selectedCompany, setSelectedCompany] = useState<CompanyData | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Contention modal state
  const [contentionModal, setContentionModal] = useState<{ companyId: string; companyName: string } | null>(null)
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([{ title: "", dueDate: "" }])
  const [isMediaPiece, setIsMediaPiece] = useState(false)
  const [mediaDate, setMediaDate] = useState("")
  const [mediaTitle, setMediaTitle] = useState("")
  const [submittingContention, setSubmittingContention] = useState(false)

  const { currentUser, members } = useTeamMember()

  // Sync with parent state when companies change externally (e.g. from DealTable/drawer)
  useEffect(() => {
    setCompanies(initialCompanies)
  }, [initialCompanies])

  const updateCompanies = (updater: (prev: CompanyData[]) => CompanyData[]) => {
    setCompanies((prev) => {
      const next = updater(prev)
      onCompaniesChange?.(next)
      return next
    })
  }

  const companiesByStage = useCallback(() => {
    const grouped: Record<string, CompanyData[]> = {}
    for (const stage of PIPELINE_STAGES) {
      grouped[stage] = companies
        .filter((c) => c.stage === stage)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    }
    return grouped
  }, [companies])

  const handleDragEnd = async (result: DropResult) => {
    const { draggableId, destination } = result
    if (!destination) return

    const newStage = destination.droppableId

    if (newStage === "INVEST") {
      try {
        await fetch("/api/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ companyId: draggableId }),
        })
        updateCompanies((prev) =>
          prev.map((c) => (c.id === draggableId ? { ...c, stage: "INVESTED" } : c))
        )
      } catch (error) {
        console.error("Failed to invest:", error)
      }
      return
    }

    // If moving to CONTENTION, show the checklist modal
    if (newStage === "CONTENTION") {
      const company = companies.find((c) => c.id === draggableId)
      if (company && company.stage !== "CONTENTION") {
        // Move the card first (optimistic)
        updateCompanies((prev) =>
          prev.map((c) => (c.id === draggableId ? { ...c, stage: newStage } : c))
        )
        try {
          await fetch("/api/companies", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: draggableId, stage: newStage }),
          })
        } catch (error) {
          console.error("Failed to update stage:", error)
        }

        // Show the contention checklist modal
        setContentionModal({ companyId: draggableId, companyName: company.name })
        setChecklistItems([{ title: "", dueDate: "" }])
        setIsMediaPiece(false)
        setMediaDate("")
        setMediaTitle(`Media: ${company.name}`)
        return
      }
    }

    updateCompanies((prev) =>
      prev.map((c) => (c.id === draggableId ? { ...c, stage: newStage } : c))
    )

    try {
      await fetch("/api/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: draggableId, stage: newStage }),
      })
    } catch (error) {
      console.error("Failed to update stage:", error)
    }
  }

  const addChecklistRow = () => {
    setChecklistItems((prev) => [...prev, { title: "", dueDate: "" }])
  }

  const updateChecklistItem = (index: number, field: keyof ChecklistItem, value: string) => {
    setChecklistItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    )
  }

  const removeChecklistItem = (index: number) => {
    setChecklistItems((prev) => prev.filter((_, i) => i !== index))
  }

  const handleContentionSubmit = async () => {
    if (!contentionModal || !currentUser) return
    setSubmittingContention(true)

    const validItems = checklistItems.filter((item) => item.title.trim())

    try {
      // Create deal tasks for the checklist
      for (const item of validItems) {
        await fetch(`/api/companies/${contentionModal.companyId}/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title.trim(),
            dueDate: item.dueDate || null,
          }),
        })
      }

      // Notify all team members of the new win plan tasks
      if (validItems.length > 0) {
        const taskSummary = validItems.map((item) => item.title.trim()).join(", ")
        for (const member of members) {
          if (member.id !== currentUser.id) {
            await fetch("/api/notifications", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: member.id,
                message: `Win plan for "${contentionModal.companyName}": ${taskSummary}`,
                taskId: null,
              }),
            })
          }
        }
      }

      // If media piece, add to calendar and notify team
      if (isMediaPiece && mediaDate) {
        await fetch("/api/podcast/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: mediaTitle.trim() || `Media: ${contentionModal.companyName}`,
            date: new Date(mediaDate).toISOString(),
            type: "SHOOT",
            notes: `Deal in contention: ${contentionModal.companyName}`,
          }),
        })

        for (const member of members) {
          if (member.id !== currentUser.id) {
            await fetch("/api/notifications", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: member.id,
                message: `Media piece scheduled for "${contentionModal.companyName}" on ${mediaDate}`,
                taskId: null,
              }),
            })
          }
        }
      }
    } catch (error) {
      console.error("Failed to create contention tasks:", error)
    }

    setSubmittingContention(false)
    setContentionModal(null)
  }

  const handleCardClick = (company: CompanyData) => {
    setSelectedCompany(company)
    setDrawerOpen(true)
  }

  const handleUpdate = async (id: string, data: Partial<CompanyData>) => {
    try {
      const res = await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        const updated = await res.json()
        updateCompanies((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)))
        if (selectedCompany?.id === id) {
          setSelectedCompany((prev) => prev ? { ...prev, ...updated } : null)
        }
      }
    } catch (error) {
      console.error("Failed to update company:", error)
    }
  }

  const handlePass = async (id: string) => {
    try {
      await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "PASSED", rejectedAt: new Date().toISOString() }),
      })
      updateCompanies((prev) =>
        prev.map((c) => (c.id === id ? { ...c, stage: "PASSED", rejectedAt: new Date().toISOString() } : c))
      )
      setDrawerOpen(false)
    } catch (error) {
      console.error("Failed to reject company:", error)
    }
  }

  const handleInvest = async (id: string) => {
    try {
      await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: id }),
      })
      updateCompanies((prev) =>
        prev.map((c) => (c.id === id ? { ...c, stage: "INVESTED" } : c))
      )
      setDrawerOpen(false)
    } catch (error) {
      console.error("Failed to invest:", error)
    }
  }

  const grouped = companiesByStage()

  return (
    <>
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-3 pb-4">
          {PIPELINE_STAGES.map((stage) => (
            <PipelineColumn
              key={stage}
              stageKey={stage}
              label={STAGE_CONFIG[stage].label}
              companies={grouped[stage] || []}
              colorClass={COLUMN_COLORS[stage] || "column-inbox"}
              onCardClick={handleCardClick}
            />
          ))}
        </div>
      </DragDropContext>

      <CompanyDrawer
        company={selectedCompany}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onUpdate={handleUpdate}
        onPass={handlePass}
        onInvest={handleInvest}
      />

      {/* Contention Checklist Modal */}
      {contentionModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setContentionModal(null)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 max-h-[90vh] overflow-y-auto">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
                    <Target className="h-4 w-4 text-orange-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-black">Win Plan</h2>
                    <p className="text-xs text-[#717e92]">{contentionModal.companyName} — Deal in Contention</p>
                  </div>
                </div>
                <button
                  onClick={() => setContentionModal(null)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Checklist */}
                <div>
                  <label className="text-sm font-semibold text-black mb-3 block">
                    What does the team need to do to win this deal?
                  </label>
                  <div className="space-y-2">
                    {checklistItems.map((item, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <span className="text-xs text-[#717e92] w-5 text-right flex-shrink-0">{index + 1}.</span>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateChecklistItem(index, "title", e.target.value)}
                          placeholder="e.g. Send brand journey video to founder"
                          autoFocus={index === 0}
                          className="flex-1 rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                        />
                        <div className="relative flex-shrink-0">
                          <Calendar className="h-3.5 w-3.5 text-[#717e92] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="date"
                            value={item.dueDate}
                            onChange={(e) => updateChecklistItem(index, "dueDate", e.target.value)}
                            className="w-[130px] rounded-lg bg-white border border-[#E4E7EC] pl-8 pr-2 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                          />
                        </div>
                        {checklistItems.length > 1 && (
                          <button
                            onClick={() => removeChecklistItem(index)}
                            className="flex-shrink-0 text-[#717e92] hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={addChecklistRow}
                    className="flex items-center gap-1.5 text-xs text-[#717e92] hover:text-black transition-colors mt-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add another item
                  </button>
                </div>

                {/* Media Piece Toggle */}
                <div className="border border-[#E4E7EC] rounded-xl p-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <div
                      onClick={() => setIsMediaPiece(!isMediaPiece)}
                      className={`relative w-10 h-5 rounded-full transition-colors ${isMediaPiece ? "bg-black" : "bg-[#E4E7EC]"}`}
                    >
                      <div className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${isMediaPiece ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Mic className="h-4 w-4 text-[#717e92]" />
                      <span className="text-sm font-medium text-black">This is a media piece</span>
                    </div>
                  </label>
                  <p className="text-xs text-[#717e92] mt-1.5 ml-[52px]">
                    Adds to the media calendar and notifies the team
                  </p>

                  {isMediaPiece && (
                    <div className="mt-3 ml-[52px] space-y-2">
                      <input
                        type="text"
                        value={mediaTitle}
                        onChange={(e) => setMediaTitle(e.target.value)}
                        placeholder="Event title"
                        className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
                      />
                      <input
                        type="date"
                        value={mediaDate}
                        onChange={(e) => setMediaDate(e.target.value)}
                        className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
                      />
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setContentionModal(null)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Skip
                  </button>
                  <button
                    onClick={handleContentionSubmit}
                    disabled={submittingContention || checklistItems.every((i) => !i.title.trim())}
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-40"
                  >
                    {submittingContention ? "Saving..." : "Save Win Plan"}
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
