"use client"

import { useState } from "react"
import { format } from "date-fns"
import {
  RefreshCw, ExternalLink, Search, ArrowUpDown,
  Trash2, TrendingUp, TrendingDown, Minus, Edit3, Save, X,
  Briefcase, ChevronDown, Upload, Loader2
} from "lucide-react"
import { getLogoUrl, formatCurrency, FUND_VEHICLES } from "@/lib/utils"
import FundingBadge from "./FundingBadge"

export interface PortfolioEntry {
  id: string
  companyId: string
  fund: string | null
  investedAt: string
  investmentAmount: number | null
  roundName: string | null
  entryValuation: number | null
  ownershipPct: number | null
  currentValuation: number | null
  moic: number | null
  notes: string | null
  lastFundingRound: string | null
  lastFundingAmount: number | null
  lastFundingDate: string | null
  lastFundingValuation: number | null
  leadInvestor: string | null
  fundingSyncedAt: string | null
  company: {
    id: string
    name: string
    website: string | null
    domain: string | null
    contactName: string | null
    contactEmail: string | null
  }
}

interface PortfolioTableProps {
  entries: PortfolioEntry[]
  onRefreshFunding: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
  onDocumentUpload: (id: string, file: File) => Promise<void>
  uploadingId: string | null
}

type SortKey = "name" | "investedAt" | "investmentAmount" | "moic" | "ownershipPct" | "currentValuation"

function MoicBadge({ moic }: { moic: number | null }) {
  if (!moic) return <span className="text-xs text-[#717e92]">—</span>
  const isUp = moic > 1.0
  const isDown = moic < 1.0
  const color = isUp ? "text-emerald-400" : isDown ? "text-red-400" : "text-[#717e92]"
  const Icon = isUp ? TrendingUp : isDown ? TrendingDown : Minus
  return (
    <div className={`flex items-center gap-1.5 ${color}`}>
      <Icon className="h-3.5 w-3.5" />
      <span className="text-sm font-semibold">{moic.toFixed(2)}x</span>
    </div>
  )
}

function ValuationChange({ entry }: { entry: PortfolioEntry }) {
  if (!entry.entryValuation || !entry.currentValuation) return null
  const change = ((entry.currentValuation - entry.entryValuation) / entry.entryValuation) * 100
  if (change === 0) return null
  const isUp = change > 0
  return (
    <span className={`text-[11px] ${isUp ? "text-emerald-400" : "text-red-400"}`}>
      {isUp ? "+" : ""}{change.toFixed(0)}%
    </span>
  )
}

export default function PortfolioTable({ entries, onRefreshFunding, onDelete, onUpdate, onDocumentUpload, uploadingId }: PortfolioTableProps) {
  const [search, setSearch] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("investedAt")
  const [sortDesc, setSortDesc] = useState(true)
  const [refreshingId, setRefreshingId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editData, setEditData] = useState<Record<string, string>>({})
  const [selectedFund, setSelectedFund] = useState<string>("")
  const [tableExpanded, setTableExpanded] = useState(true)

  const filtered = entries.filter((e) =>
    e.company.name.toLowerCase().includes(search.toLowerCase()) ||
    e.company.domain?.toLowerCase().includes(search.toLowerCase())
  )

  const sortEntries = (list: PortfolioEntry[]) => {
    return [...list].sort((a, b) => {
      let cmp = 0
      switch (sortKey) {
        case "name":
          cmp = a.company.name.localeCompare(b.company.name); break
        case "investedAt":
          cmp = new Date(a.investedAt).getTime() - new Date(b.investedAt).getTime(); break
        case "investmentAmount":
          cmp = (a.investmentAmount || 0) - (b.investmentAmount || 0); break
        case "moic":
          cmp = (a.moic || 0) - (b.moic || 0); break
        case "ownershipPct":
          cmp = (a.ownershipPct || 0) - (b.ownershipPct || 0); break
        case "currentValuation":
          cmp = (a.currentValuation || 0) - (b.currentValuation || 0); break
      }
      return sortDesc ? -cmp : cmp
    })
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc(!sortDesc)
    else { setSortKey(key); setSortDesc(true) }
  }

  const handleRefresh = async (id: string) => {
    setRefreshingId(id)
    await onRefreshFunding(id)
    setRefreshingId(null)
  }

  const startEdit = (entry: PortfolioEntry) => {
    setEditingId(entry.id)
    setEditData({
      fund: entry.fund || "",
      investmentAmount: entry.investmentAmount?.toString() || "",
      roundName: entry.roundName || "",
      entryValuation: entry.entryValuation?.toString() || "",
      ownershipPct: entry.ownershipPct?.toString() || "",
      currentValuation: entry.currentValuation?.toString() || "",
      notes: entry.notes || "",
    })
  }

  const saveEdit = async (id: string) => {
    const updates: Record<string, unknown> = {}
    updates.fund = editData.fund || null
    if (editData.investmentAmount) updates.investmentAmount = parseFloat(editData.investmentAmount)
    if (editData.roundName) updates.roundName = editData.roundName
    if (editData.entryValuation) updates.entryValuation = parseFloat(editData.entryValuation)
    if (editData.ownershipPct) updates.ownershipPct = parseFloat(editData.ownershipPct)
    if (editData.currentValuation) updates.currentValuation = parseFloat(editData.currentValuation)
    if (editData.notes !== undefined) updates.notes = editData.notes || null

    const entryVal = parseFloat(editData.entryValuation)
    const curVal = parseFloat(editData.currentValuation)
    if (entryVal > 0 && curVal > 0) {
      updates.moic = curVal / entryVal
    }

    await onUpdate(id, updates)
    setEditingId(null)
  }

  // Summary stats
  const totalInvested = entries.reduce((s, e) => s + (e.investmentAmount || 0), 0)
  const totalCurrentValue = entries.reduce((s, e) => {
    if (e.ownershipPct && e.currentValuation) {
      return s + (e.ownershipPct / 100) * e.currentValuation
    }
    return s + (e.investmentAmount || 0)
  }, 0)
  const avgMoic = entries.filter(e => e.moic).length > 0
    ? entries.reduce((s, e) => s + (e.moic || 0), 0) / entries.filter(e => e.moic).length
    : null

  // Group entries by fund
  const fundGroups = FUND_VEHICLES.map((f) => {
    const fundEntries = filtered.filter((e) => e.fund === f.value)
    const fundInvested = fundEntries.reduce((s, e) => s + (e.investmentAmount || 0), 0)
    return { ...f, entries: sortEntries(fundEntries), invested: fundInvested }
  })
  const unassigned = filtered.filter((e) => !e.fund || !FUND_VEHICLES.some((f) => f.value === e.fund))
  const unassignedInvested = unassigned.reduce((s, e) => s + (e.investmentAmount || 0), 0)

  const SortHeader = ({ label, sortKeyName }: { label: string; sortKeyName: SortKey }) => (
    <button onClick={() => toggleSort(sortKeyName)} className="flex items-center gap-1 text-xs font-medium text-[#717e92] uppercase tracking-wider hover:text-black">
      {label}
      <ArrowUpDown className="h-3 w-3" />
    </button>
  )

  const renderRow = (entry: PortfolioEntry) => (
    <tr key={entry.id} className="border-b border-[#E4E7EC] hover:bg-[#F3F3F3] transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center flex-shrink-0">
            {entry.company.domain ? (
              <img
                src={getLogoUrl(entry.company.domain)}
                alt=""
                className="h-5 w-5 object-contain"
                onError={(e) => {
                  const t = e.target as HTMLImageElement
                  t.style.display = "none"
                  t.parentElement!.innerHTML = `<span class="text-xs font-bold text-black">${entry.company.name[0]}</span>`
                }}
              />
            ) : (
              <span className="text-xs font-bold text-black">{entry.company.name[0]}</span>
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-black">{entry.company.name}</p>
            {entry.company.website && (
              <a href={entry.company.website.startsWith("http") ? entry.company.website : `https://${entry.company.website}`} target="_blank" rel="noopener noreferrer" className="text-xs text-black hover:text-black flex items-center gap-1">
                <ExternalLink className="h-3 w-3" />
                {entry.company.domain}
              </a>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.roundName} onChange={(e) => setEditData({ ...editData, roundName: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Seed" />
        ) : (
          <div>
            <p className="text-sm text-black">{entry.roundName || "—"}</p>
            <p className="text-xs text-[#717e92]">{format(new Date(entry.investedAt), "MMM yyyy")}</p>
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.investmentAmount} onChange={(e) => setEditData({ ...editData, investmentAmount: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="1000000" type="number" />
        ) : (
          <span className="text-sm font-medium text-black">{formatCurrency(entry.investmentAmount)}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <div className="space-y-1">
            <input value={editData.entryValuation} onChange={(e) => setEditData({ ...editData, entryValuation: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Entry val." type="number" />
            <input value={editData.currentValuation} onChange={(e) => setEditData({ ...editData, currentValuation: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Current val." type="number" />
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-black">{formatCurrency(entry.currentValuation)}</span>
              <ValuationChange entry={entry} />
            </div>
            {entry.entryValuation && entry.currentValuation && entry.entryValuation !== entry.currentValuation && (
              <p className="text-xs text-[#717e92]">from {formatCurrency(entry.entryValuation)}</p>
            )}
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.ownershipPct} onChange={(e) => setEditData({ ...editData, ownershipPct: e.target.value })} className="w-16 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="10" type="number" step="0.01" />
        ) : (
          <span className="text-sm text-black">{entry.ownershipPct ? `${entry.ownershipPct}%` : "—"}</span>
        )}
      </td>
      <td className="px-4 py-3"><MoicBadge moic={entry.moic} /></td>
      <td className="px-4 py-3">
        <FundingBadge roundType={entry.lastFundingRound} amount={entry.lastFundingAmount} />
        {entry.leadInvestor && <p className="text-[10px] text-[#717e92] mt-0.5">{entry.leadInvestor}</p>}
        {entry.fundingSyncedAt && <p className="text-[10px] text-[#717e92] mt-0.5">Synced {format(new Date(entry.fundingSyncedAt), "MMM d")}</p>}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          {editingId === entry.id ? (
            <>
              <button onClick={() => saveEdit(entry.id)} className="rounded-lg p-2 text-emerald-400 hover:bg-emerald-500/10 transition-colors" title="Save"><Save className="h-4 w-4" /></button>
              <button onClick={() => setEditingId(null)} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] transition-colors" title="Cancel"><X className="h-4 w-4" /></button>
            </>
          ) : (
            <>
              <label className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors cursor-pointer" title="Upload deal document">
                {uploadingId === entry.id ? <Loader2 className="h-4 w-4 animate-spin text-black" /> : <Upload className="h-4 w-4" />}
                <input type="file" accept=".pdf,.txt,.csv,.doc,.docx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onDocumentUpload(entry.id, f); e.target.value = "" }} />
              </label>
              <button onClick={() => startEdit(entry)} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors" title="Edit investment details"><Edit3 className="h-4 w-4" /></button>
              <button onClick={() => handleRefresh(entry.id)} disabled={refreshingId === entry.id} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors disabled:opacity-50" title="Refresh funding data"><RefreshCw className={`h-4 w-4 ${refreshingId === entry.id ? "animate-spin" : ""}`} /></button>
              <button onClick={() => onDelete(entry.id)} className="rounded-lg p-2 text-[#717e92] hover:bg-red-500/10 hover:text-red-400 transition-colors" title="Remove from portfolio"><Trash2 className="h-4 w-4" /></button>
            </>
          )}
        </div>
      </td>
    </tr>
  )

  const renderMainRow = (entry: PortfolioEntry) => (
    <tr key={entry.id} className="border-b border-[#E4E7EC] hover:bg-[#F3F3F3] transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center flex-shrink-0">
            {entry.company.domain ? (
              <img
                src={getLogoUrl(entry.company.domain)}
                alt=""
                className="h-5 w-5 object-contain"
                onError={(e) => {
                  const t = e.target as HTMLImageElement
                  t.style.display = "none"
                  t.parentElement!.innerHTML = `<span class="text-xs font-bold text-black">${entry.company.name[0]}</span>`
                }}
              />
            ) : (
              <span className="text-xs font-bold text-black">{entry.company.name[0]}</span>
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-black">{entry.company.name}</p>
            {entry.company.website && (
              <a href={entry.company.website.startsWith("http") ? entry.company.website : `https://${entry.company.website}`} target="_blank" rel="noopener noreferrer" className="text-xs text-black hover:text-black flex items-center gap-1">
                <ExternalLink className="h-3 w-3" />
                {entry.company.domain}
              </a>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <select value={editData.fund} onChange={(e) => setEditData({ ...editData, fund: e.target.value })} className="w-28 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black">
            <option value="">None</option>
            {FUND_VEHICLES.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        ) : (
          <span className="text-xs font-medium text-[#717e92]">{entry.fund || "—"}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.roundName} onChange={(e) => setEditData({ ...editData, roundName: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Seed" />
        ) : (
          <div>
            <p className="text-sm text-black">{entry.roundName || "—"}</p>
            <p className="text-xs text-[#717e92]">{format(new Date(entry.investedAt), "MMM yyyy")}</p>
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.investmentAmount} onChange={(e) => setEditData({ ...editData, investmentAmount: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="1000000" type="number" />
        ) : (
          <span className="text-sm font-medium text-black">{formatCurrency(entry.investmentAmount)}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <div className="space-y-1">
            <input value={editData.entryValuation} onChange={(e) => setEditData({ ...editData, entryValuation: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Entry val." type="number" />
            <input value={editData.currentValuation} onChange={(e) => setEditData({ ...editData, currentValuation: e.target.value })} className="w-24 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="Current val." type="number" />
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-black">{formatCurrency(entry.currentValuation)}</span>
              <ValuationChange entry={entry} />
            </div>
            {entry.entryValuation && entry.currentValuation && entry.entryValuation !== entry.currentValuation && (
              <p className="text-xs text-[#717e92]">from {formatCurrency(entry.entryValuation)}</p>
            )}
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        {editingId === entry.id ? (
          <input value={editData.ownershipPct} onChange={(e) => setEditData({ ...editData, ownershipPct: e.target.value })} className="w-16 rounded bg-[#F3F3F3] border border-[#E4E7EC] px-2 py-1 text-xs text-black" placeholder="10" type="number" step="0.01" />
        ) : (
          <span className="text-sm text-black">{entry.ownershipPct ? `${entry.ownershipPct}%` : "—"}</span>
        )}
      </td>
      <td className="px-4 py-3"><MoicBadge moic={entry.moic} /></td>
      <td className="px-4 py-3">
        <FundingBadge roundType={entry.lastFundingRound} amount={entry.lastFundingAmount} />
        {entry.leadInvestor && <p className="text-[10px] text-[#717e92] mt-0.5">{entry.leadInvestor}</p>}
        {entry.fundingSyncedAt && <p className="text-[10px] text-[#717e92] mt-0.5">Synced {format(new Date(entry.fundingSyncedAt), "MMM d")}</p>}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          {editingId === entry.id ? (
            <>
              <button onClick={() => saveEdit(entry.id)} className="rounded-lg p-2 text-emerald-400 hover:bg-emerald-500/10 transition-colors" title="Save"><Save className="h-4 w-4" /></button>
              <button onClick={() => setEditingId(null)} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] transition-colors" title="Cancel"><X className="h-4 w-4" /></button>
            </>
          ) : (
            <>
              <label className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors cursor-pointer" title="Upload deal document">
                {uploadingId === entry.id ? <Loader2 className="h-4 w-4 animate-spin text-black" /> : <Upload className="h-4 w-4" />}
                <input type="file" accept=".pdf,.txt,.csv,.doc,.docx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onDocumentUpload(entry.id, f); e.target.value = "" }} />
              </label>
              <button onClick={() => startEdit(entry)} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors" title="Edit investment details"><Edit3 className="h-4 w-4" /></button>
              <button onClick={() => handleRefresh(entry.id)} disabled={refreshingId === entry.id} className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors disabled:opacity-50" title="Refresh funding data"><RefreshCw className={`h-4 w-4 ${refreshingId === entry.id ? "animate-spin" : ""}`} /></button>
              <button onClick={() => onDelete(entry.id)} className="rounded-lg p-2 text-[#717e92] hover:bg-red-500/10 hover:text-red-400 transition-colors" title="Remove from portfolio"><Trash2 className="h-4 w-4" /></button>
            </>
          )}
        </div>
      </td>
    </tr>
  )

  const tableHeaders = (
    <tr className="border-b border-[#E4E7EC]">
      <th className="text-left px-4 py-2"><SortHeader label="Company" sortKeyName="name" /></th>
      <th className="text-left px-4 py-2"><SortHeader label="Round" sortKeyName="investedAt" /></th>
      <th className="text-left px-4 py-2"><SortHeader label="Invested" sortKeyName="investmentAmount" /></th>
      <th className="text-left px-4 py-2"><SortHeader label="Valuation" sortKeyName="currentValuation" /></th>
      <th className="text-left px-4 py-2"><SortHeader label="Own. %" sortKeyName="ownershipPct" /></th>
      <th className="text-left px-4 py-2"><SortHeader label="MOIC" sortKeyName="moic" /></th>
      <th className="text-left px-4 py-2">
        <span className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Latest Round</span>
      </th>
      <th className="text-right px-4 py-2">
        <span className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Actions</span>
      </th>
    </tr>
  )

  const selectedGroup = selectedFund
    ? fundGroups.find((g) => g.value === selectedFund) || null
    : null
  const selectedEntries = selectedGroup ? selectedGroup.entries : []
  const selectedInvested = selectedGroup ? selectedGroup.invested : 0

  return (
    <div>
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-xl p-4">
          <p className="text-xs text-[#717e92] mb-1">Total Invested</p>
          <p className="text-lg font-semibold text-black">{formatCurrency(totalInvested)}</p>
        </div>
        <div className="glass rounded-xl p-4">
          <p className="text-xs text-[#717e92] mb-1">Current Value</p>
          <p className="text-lg font-semibold text-emerald-400">{formatCurrency(totalCurrentValue)}</p>
        </div>
        <div className="glass rounded-xl p-4">
          <p className="text-xs text-[#717e92] mb-1">Avg MOIC</p>
          <p className="text-lg font-semibold text-black">{avgMoic ? `${avgMoic.toFixed(2)}x` : "—"}</p>
        </div>
        <div className="glass rounded-xl p-4">
          <p className="text-xs text-[#717e92] mb-1">Companies</p>
          <p className="text-lg font-semibold text-black">{entries.length}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#717e92]" />
        <input
          type="text"
          placeholder="Search portfolio companies..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md rounded-xl bg-white border border-[#E4E7EC] pl-10 pr-4 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
        />
      </div>

      {/* Total Portfolio Table */}
      <div className="mb-8">
        <div className="glass rounded-xl overflow-hidden">
          <button
            onClick={() => setTableExpanded(!tableExpanded)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F9FAFB] transition-colors"
          >
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-black uppercase tracking-wide">Total Portfolio</h2>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">
                {filtered.length}
              </span>
            </div>
            <ChevronDown className={`h-4 w-4 text-[#717e92] transition-transform ${tableExpanded ? "" : "-rotate-90"}`} />
          </button>

          {tableExpanded && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-t border-[#E4E7EC]">
                      <th className="text-left px-4 py-2"><SortHeader label="Company" sortKeyName="name" /></th>
                      <th className="text-left px-4 py-2">
                        <span className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Fund</span>
                      </th>
                      <th className="text-left px-4 py-2"><SortHeader label="Round" sortKeyName="investedAt" /></th>
                      <th className="text-left px-4 py-2"><SortHeader label="Invested" sortKeyName="investmentAmount" /></th>
                      <th className="text-left px-4 py-2"><SortHeader label="Valuation" sortKeyName="currentValuation" /></th>
                      <th className="text-left px-4 py-2"><SortHeader label="Own. %" sortKeyName="ownershipPct" /></th>
                      <th className="text-left px-4 py-2"><SortHeader label="MOIC" sortKeyName="moic" /></th>
                      <th className="text-left px-4 py-2">
                        <span className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Latest Round</span>
                      </th>
                      <th className="text-right px-4 py-2">
                        <span className="text-xs font-medium text-[#717e92] uppercase tracking-wider">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortEntries(filtered).map((entry) => renderMainRow(entry))}
                  </tbody>
                </table>
              </div>

              {filtered.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16">
                  <div className="h-12 w-12 rounded-full bg-[#F3F3F3] flex items-center justify-center mb-3">
                    <span className="text-2xl text-[#717e92]">📊</span>
                  </div>
                  <p className="text-sm text-[#717e92]">No portfolio companies yet</p>
                  <p className="text-xs text-[#717e92] mt-1">
                    Move deals to &quot;Invest&quot; from the pipeline or add companies manually
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Fund / Vehicle Dropdown */}
      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-sm font-bold text-black uppercase tracking-wide">By Fund / Vehicle</h2>
        <select
          value={selectedFund}
          onChange={(e) => setSelectedFund(e.target.value)}
          className="rounded-lg bg-white border border-[#E4E7EC] px-3 py-1.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30"
        >
          <option value="">Select a vehicle...</option>
          {FUND_VEHICLES.map((f) => {
            const count = fundGroups.find((g) => g.value === f.value)?.entries.length || 0
            return (
              <option key={f.value} value={f.value}>
                {f.label} ({count})
              </option>
            )
          })}
          {unassigned.length > 0 && (
            <option value="_unassigned">Unassigned ({unassigned.length})</option>
          )}
        </select>
      </div>

      {selectedFund && (
        <div className="glass rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E7EC] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#717e92]" />
              <span className="text-sm font-semibold text-black">
                {selectedFund === "_unassigned" ? "Unassigned" : selectedGroup?.label}
              </span>
            </div>
            <span className="text-xs text-[#717e92]">
              {selectedFund === "_unassigned" ? unassigned.length : selectedEntries.length} companies · {formatCurrency(selectedFund === "_unassigned" ? unassignedInvested : selectedInvested)} invested
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>{tableHeaders}</thead>
              <tbody>
                {(selectedFund === "_unassigned" ? sortEntries(unassigned) : selectedEntries).map((entry) => renderRow(entry))}
              </tbody>
            </table>
          </div>
          {(selectedFund === "_unassigned" ? unassigned : selectedEntries).length === 0 && (
            <div className="flex items-center justify-center py-8">
              <p className="text-sm text-[#717e92]">No investments in this vehicle</p>
            </div>
          )}
        </div>
      )}

      {!selectedFund && (
        <div className="glass rounded-xl flex items-center justify-center py-8">
          <p className="text-sm text-[#717e92]">Select a fund or vehicle above to view its investments</p>
        </div>
      )}
    </div>
  )
}
