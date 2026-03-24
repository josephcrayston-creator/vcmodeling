"use client"

import { useState, useEffect } from "react"
import { RefreshCw, Plus, X, DollarSign, Percent, Calendar, FileText, Briefcase, Upload, Sparkles } from "lucide-react"
import PortfolioTable, { type PortfolioEntry } from "@/components/portfolio/PortfolioTable"
import { FUND_VEHICLES } from "@/lib/utils"


interface AddFormData {
  companyName: string
  website: string
  fund: string
  roundName: string
  roundSize: string
  investmentAmount: string
  entryValuation: string
  ownershipPct: string
  shareType: string
  investedAt: string
  notes: string
}

const emptyForm: AddFormData = {
  companyName: "", website: "", fund: "", roundName: "", roundSize: "", investmentAmount: "",
  entryValuation: "", ownershipPct: "", shareType: "", investedAt: "", notes: "",
}

export default function PortfolioPage() {
  const [entries, setEntries] = useState<PortfolioEntry[]>([])
  const [, setLoading] = useState(false)
  const [syncingAll, setSyncingAll] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [addForm, setAddForm] = useState<AddFormData>(emptyForm)
  const [adding, setAdding] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState<string | null>(null)
  const [uploadingEntryId, setUploadingEntryId] = useState<string | null>(null)

  const handleDocumentUpload = async (file: File) => {
    setExtracting(true)
    setExtractError(null)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/portfolio/extract", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) {
        setExtractError(data.error || "Failed to extract")
        return
      }
      // Auto-fill form fields from extracted data
      setAddForm((prev) => ({
        ...prev,
        companyName: data.companyName || prev.companyName,
        investmentAmount: data.investmentAmount ? String(data.investmentAmount) : prev.investmentAmount,
        entryValuation: data.entryValuation ? String(data.entryValuation) : prev.entryValuation,
        roundSize: data.roundSize ? String(data.roundSize) : prev.roundSize,
        roundName: data.roundName || prev.roundName,
        ownershipPct: data.ownershipPct ? String(data.ownershipPct) : prev.ownershipPct,
        shareType: data.shareType || prev.shareType,
        investedAt: data.investedAt || prev.investedAt,
        notes: data.notes || prev.notes,
      }))
    } catch {
      setExtractError("Failed to process document")
    }
    setExtracting(false)
  }

  const handleDocumentUploadForEntry = async (id: string, file: File) => {
    setUploadingEntryId(id)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/portfolio/extract", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || "Failed to extract document")
        setUploadingEntryId(null)
        return
      }

      const updates: Record<string, unknown> = {}
      if (data.investmentAmount) updates.investmentAmount = data.investmentAmount
      if (data.entryValuation) updates.entryValuation = data.entryValuation
      if (data.roundSize) updates.roundSize = data.roundSize
      if (data.roundName) updates.roundName = data.roundName
      if (data.ownershipPct) updates.ownershipPct = data.ownershipPct
      if (data.shareType) updates.shareType = data.shareType
      if (data.notes) updates.notes = data.notes
      if (data.investedAt) updates.investedAt = new Date(data.investedAt).toISOString()

      // Set currentValuation = entryValuation initially, MOIC = 1
      if (data.entryValuation) {
        updates.currentValuation = data.entryValuation
        updates.moic = 1
      }

      if (Object.keys(updates).length > 0) {
        await handleUpdate(id, updates)
      } else {
        alert("No investment details found in the document")
      }
    } catch {
      alert("Failed to process document")
    }
    setUploadingEntryId(null)
  }

  const fetchPortfolio = async () => {
    try {
      const res = await fetch("/api/portfolio")
      if (res.ok) {
        setEntries(await res.json())
      } else {
        setEntries([])
      }
    } catch {
      setEntries([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPortfolio()
  }, [])

  const handleRefreshFunding = async (id: string) => {
    try {
      const res = await fetch(`/api/portfolio/${id}/funding`, { method: "POST" })
      if (res.ok) {
        const updated = await res.json()
        setEntries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, ...updated } : e))
        )
      }
    } catch (error) {
      console.error("Failed to refresh funding:", error)
    }
  }

  const handleSyncAll = async () => {
    setSyncingAll(true)
    for (const entry of entries) {
      await handleRefreshFunding(entry.id)
    }
    setSyncingAll(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this company from your portfolio?")) return
    try {
      await fetch(`/api/portfolio/${id}`, { method: "DELETE" })
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (error) {
      console.error("Failed to delete:", error)
    }
  }

  const handleUpdate = async (id: string, data: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/portfolio/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        const updated = await res.json()
        setEntries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, ...updated } : e))
        )
      }
    } catch (error) {
      console.error("Failed to update:", error)
    }
  }

  const handleAddInvestment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addForm.companyName.trim()) return
    setAdding(true)

    try {
      // First create the company
      const companyRes = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addForm.companyName.trim(),
          website: addForm.website || undefined,
        }),
      })

      let companyId: string
      if (companyRes.ok) {
        const company = await companyRes.json()
        companyId = company.id
      } else {
        // Fallback: use a temp ID
        companyId = `manual-${Date.now()}`
      }

      // Then create the portfolio entry
      const portfolioRes = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          fund: addForm.fund || undefined,
          investmentAmount: addForm.investmentAmount,
          roundName: addForm.roundName,
          roundSize: addForm.roundSize,
          entryValuation: addForm.entryValuation,
          ownershipPct: addForm.ownershipPct,
          shareType: addForm.shareType || undefined,
          investedAt: addForm.investedAt || undefined,
          notes: addForm.notes || undefined,
        }),
      })

      if (portfolioRes.ok) {
        await fetchPortfolio()
      }
    } catch (error) {
      console.error("Failed to add investment:", error)
    } finally {
      setAdding(false)
      setShowAddModal(false)
      setAddForm(emptyForm)
    }
  }

  const updateField = (field: keyof AddFormData, value: string) => {
    setAddForm((prev) => {
      const next = { ...prev, [field]: value }
      // Auto-calculate ownership % when investment amount and entry valuation are both set
      const amt = parseFloat(field === "investmentAmount" ? value : next.investmentAmount)
      const val = parseFloat(field === "entryValuation" ? value : next.entryValuation)
      if (amt > 0 && val > 0) {
        next.ownershipPct = ((amt / val) * 100).toFixed(8).replace(/0+$/, "").replace(/\.$/, "")
      }
      return next
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div />
        <div className="flex items-center gap-3">
          <button
            onClick={handleSyncAll}
            disabled={syncingAll}
            className="flex items-center gap-2 rounded-xl bg-[#F3F3F3] border border-[#E4E7EC] px-4 py-2 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncingAll ? "animate-spin" : ""}`} />
            {syncingAll ? "Syncing..." : "Sync All Funding"}
          </button>
          <button
            onClick={() => { setAddForm(emptyForm); setShowAddModal(true) }}
            className="flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Investment
          </button>
        </div>
      </div>

      <PortfolioTable
        entries={entries}
        onRefreshFunding={handleRefreshFunding}
        onDelete={handleDelete}
        onUpdate={handleUpdate}
        onDocumentUpload={handleDocumentUploadForEntry}
        uploadingId={uploadingEntryId}
      />

      {/* Add Investment Modal */}
      {showAddModal && (
        <>
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2">
            <div className="glass rounded-2xl border border-[#E4E7EC] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <h2 className="text-base font-semibold text-black">Add Investment</h2>
                <button onClick={() => setShowAddModal(false)} className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddInvestment} className="p-6 space-y-4">
                {/* Document Upload */}
                <div>
                  <label
                    className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 cursor-pointer transition-colors ${extracting ? "border-black/30 bg-black/5" : "border-[#E4E7EC] hover:border-black/30 hover:bg-[#F9FAFB]"}`}
                    onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }}
                    onDrop={(e) => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files[0]; if (f) handleDocumentUpload(f) }}
                  >
                    {extracting ? (
                      <>
                        <Sparkles className="h-5 w-5 text-black animate-pulse" />
                        <span className="text-sm font-medium text-black">Analyzing document...</span>
                        <span className="text-xs text-[#717e92]">Extracting investment details with AI</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5 text-[#717e92]" />
                        <span className="text-sm font-medium text-[#717e92]">Upload a deal document to auto-fill</span>
                        <span className="text-xs text-[#717e92]">Term sheet, subscription agreement, or cap table (PDF, Word)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv,.doc,.docx"
                      className="hidden"
                      disabled={extracting}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleDocumentUpload(f); e.target.value = "" }}
                    />
                  </label>
                  {extractError && <p className="text-xs text-red-500 mt-1.5">{extractError}</p>}
                </div>

                {/* Company Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      Company Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text" required
                      value={addForm.companyName}
                      onChange={(e) => updateField("companyName", e.target.value)}
                      placeholder="e.g. Acme Corp"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-[#717e92] mb-1.5 block">Website</label>
                    <input
                      type="text"
                      value={addForm.website}
                      onChange={(e) => updateField("website", e.target.value)}
                      placeholder="acme.com"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                </div>

                {/* Fund / Vehicle */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#717e92]" />
                    Fund / Vehicle <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={addForm.fund}
                    onChange={(e) => updateField("fund", e.target.value)}
                    required
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  >
                    <option value="">Select fund...</option>
                    {FUND_VEHICLES.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>

                <div className="border-t border-[#E4E7EC] pt-4">
                  <p className="text-xs font-medium text-[#717e92] uppercase tracking-wider mb-3">Investment Details</p>
                </div>

                {/* Round & Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <FileText className="h-3.5 w-3.5 text-[#717e92]" />
                      Round
                    </label>
                    <input
                      type="text"
                      value={addForm.roundName}
                      onChange={(e) => updateField("roundName", e.target.value)}
                      placeholder="e.g. Seed, Series A"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                      Investment Date
                    </label>
                    <input
                      type="date"
                      value={addForm.investedAt}
                      onChange={(e) => updateField("investedAt", e.target.value)}
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors [color-scheme:light]"
                    />
                  </div>
                </div>

                {/* Amount & Round Size */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                      Amount Invested ($)
                    </label>
                    <input
                      type="number"
                      value={addForm.investmentAmount}
                      onChange={(e) => updateField("investmentAmount", e.target.value)}
                      placeholder="2000000"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                      Round Size ($)
                    </label>
                    <input
                      type="number"
                      value={addForm.roundSize}
                      onChange={(e) => updateField("roundSize", e.target.value)}
                      placeholder="10000000"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                </div>

                {/* Entry Valuation */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                      Entry Valuation / Post-Money ($)
                    </label>
                    <input
                      type="number"
                      value={addForm.entryValuation}
                      onChange={(e) => updateField("entryValuation", e.target.value)}
                      placeholder="50000000"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                  <div />
                </div>

                {/* Ownership */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Percent className="h-3.5 w-3.5 text-[#717e92]" />
                      Ownership (%)
                    </label>
                    <input
                      type="number" step="0.01"
                      value={addForm.ownershipPct}
                      onChange={(e) => updateField("ownershipPct", e.target.value)}
                      placeholder="10"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                    {addForm.investmentAmount && addForm.entryValuation && parseFloat(addForm.entryValuation) > 0 && (
                      <p className="text-[11px] text-[#717e92] mt-1">
                        Auto-calculated from investment / post-money valuation
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium text-[#717e92] mb-1.5 block">Share Type</label>
                    <input
                      type="text"
                      value={addForm.shareType}
                      onChange={(e) => updateField("shareType", e.target.value)}
                      placeholder="e.g. Series A Preferred, SAFE, Common"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-[#717e92] mb-1.5 block">Notes</label>
                    <input
                      type="text"
                      value={addForm.notes}
                      onChange={(e) => updateField("notes", e.target.value)}
                      placeholder="Lead investor, co-invest, board seat, etc."
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 transition-colors"
                    />
                  </div>
                </div>

                {/* Auto-compute preview */}
                {addForm.investmentAmount && addForm.entryValuation && (
                  <div className="rounded-lg bg-[#F3F3F3] border border-[#E4E7EC] px-4 py-3">
                    <p className="text-xs text-black">
                      Investing <span className="font-semibold">${parseFloat(addForm.investmentAmount).toLocaleString()}</span>
                      {addForm.roundSize && <> in a <span className="font-semibold">${parseFloat(addForm.roundSize).toLocaleString()}</span> round</>}
                      {" "}at a <span className="font-semibold">${parseFloat(addForm.entryValuation).toLocaleString()}</span> post-money valuation
                      {addForm.ownershipPct && <> for <span className="font-semibold">{addForm.ownershipPct}%</span> ownership</>}.
                      MOIC will update automatically as new funding rounds are tracked.
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowAddModal(false)} className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors">
                    Cancel
                  </button>
                  <button type="submit" disabled={adding} className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50">
                    {adding ? "Adding..." : "Add Investment"}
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
