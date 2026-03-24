"use client"

import { useState, useEffect, useRef } from "react"
import {
  Plus, X, Globe, User, Mail, DollarSign,
  Link2, Briefcase, Users, FileText, Upload, Tag, Layers
} from "lucide-react"
import PipelineBoard from "@/components/pipeline/PipelineBoard"
import DealTable, { RejectedDeals } from "@/components/pipeline/DealTable"
import ContentionDeals from "@/components/pipeline/ContentionDeals"
import CompanyDrawer from "@/components/pipeline/CompanyDrawer"
import type { CompanyData } from "@/components/pipeline/CompanyCard"
import { TEAM_MEMBERS, PIPELINE_STAGES, STAGE_CONFIG } from "@/lib/utils"

export default function PipelinePage() {
  const [companies, setCompanies] = useState<CompanyData[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [newCompany, setNewCompany] = useState({
    name: "", website: "", stage: "INBOX",
    founderName: "", founderContact: "", valuation: "", dealSize: "",
    roundSize: "", roundName: "", dataRoomUrl: "", dealOwner: "",
    oneLiner: "", sector: "", investmentStage: "",
  })
  const [tableDrawerCompany, setTableDrawerCompany] = useState<CompanyData | null>(null)
  const [tableDrawerOpen, setTableDrawerOpen] = useState(false)
  const [pitchDeckFile, setPitchDeckFile] = useState<File | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const pitchDeckInputRef = useRef<HTMLInputElement>(null)


  const fetchCompanies = async () => {
    try {
      const res = await fetch("/api/companies")
      if (res.ok) {
        setCompanies(await res.json())
      } else {
        setCompanies([])
      }
    } catch {
      setCompanies([])
    }
  }

  useEffect(() => {
    fetchCompanies()
  }, [])

  const handleCompaniesChange = (updated: CompanyData[]) => {
    setCompanies(updated)
  }

  const handleTableUpdate = async (id: string, data: Partial<CompanyData>) => {
    try {
      const res = await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        const updated = await res.json()
        setCompanies((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)))
        if (tableDrawerCompany?.id === id) {
          setTableDrawerCompany((prev) => prev ? { ...prev, ...updated } : null)
        }
      }
    } catch (err) {
      console.error("Failed to update:", err)
    }
  }

  const handleTablePass = async (id: string) => {
    try {
      await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "PASSED", rejectedAt: new Date().toISOString() }),
      })
      setCompanies((prev) =>
        prev.map((c) => (c.id === id ? { ...c, stage: "PASSED", rejectedAt: new Date().toISOString() } : c))
      )
      setTableDrawerOpen(false)
    } catch (err) {
      console.error("Failed to reject:", err)
    }
  }

  const handleTableInvest = async (id: string) => {
    try {
      await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: id }),
      })
      setCompanies((prev) =>
        prev.map((c) => (c.id === id ? { ...c, stage: "INVESTED" } : c))
      )
      setTableDrawerOpen(false)
    } catch (err) {
      console.error("Failed to invest:", err)
    }
  }

  const handleTableCompanyClick = (company: CompanyData) => {
    setTableDrawerCompany(company)
    setTableDrawerOpen(true)
  }

  const activeCount = companies.filter(
    (c) => !["PASSED", "INVESTED"].includes(c.stage)
  ).length

  const resetNewCompany = () => {
    setNewCompany({
      name: "", website: "", stage: "INBOX",
      founderName: "", founderContact: "", valuation: "", dealSize: "",
      roundSize: "", roundName: "", dataRoomUrl: "", dealOwner: "",
      oneLiner: "", sector: "", investmentStage: "",
    })
  }

  return (
    <div>
      {/* Action Bar */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => {
            resetNewCompany()
            setShowAddModal(true)
            setTimeout(() => nameInputRef.current?.focus(), 100)
          }}
          className="flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Deal
        </button>
        <p className="text-sm text-[#717e92]">
          {activeCount} active deal{activeCount !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Pipeline Board with flow visualization */}
      <PipelineBoard
        initialCompanies={companies}
        onCompaniesChange={handleCompaniesChange}
      />

      {/* Deals in Contention */}
      <div className="mt-8">
        <ContentionDeals
          companies={companies}
          onCompanyClick={handleTableCompanyClick}
        />
      </div>

      {/* Deal List */}
      <div className="mt-8">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-black uppercase tracking-wide">All Deals</h2>
        </div>
        <DealTable
          companies={companies}
          onCompanyClick={handleTableCompanyClick}
          onUpdate={handleTableUpdate}
        />
      </div>

      {/* Rejected Deals */}
      <div className="mt-6">
        <RejectedDeals
          companies={companies}
          onCompanyClick={handleTableCompanyClick}
        />
      </div>

      {/* Table Drawer (for clicking deals in table/rejected list) */}
      <CompanyDrawer
        company={tableDrawerCompany}
        open={tableDrawerOpen}
        onClose={() => setTableDrawerOpen(false)}
        onUpdate={handleTableUpdate}
        onPass={handleTablePass}
        onInvest={handleTableInvest}
      />

      {/* Add Company Modal */}
      {showAddModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 max-h-[90vh] overflow-y-auto">
            <div className="glass rounded-2xl border border-[#E4E7EC] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <h2 className="text-base font-semibold text-black">Add Deal</h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!newCompany.name.trim()) return
                  const domain = newCompany.website
                    ? newCompany.website.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
                    : null

                  let pitchDeckUrl: string | null = null
                  if (pitchDeckFile) {
                    try {
                      const formData = new FormData()
                      formData.append("file", pitchDeckFile)
                      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData })
                      if (uploadRes.ok) {
                        const { url } = await uploadRes.json()
                        pitchDeckUrl = url
                      }
                    } catch (err) {
                      console.error("Failed to upload pitch deck:", err)
                    }
                  }

                  const company: CompanyData = {
                    id: `manual-${Date.now()}`,
                    name: newCompany.name.trim(),
                    website: newCompany.website || null,
                    domain,
                    contactName: null,
                    contactEmail: null,
                    emailSummary: null,
                    stage: newCompany.stage,
                    notes: null,
                    founderName: newCompany.founderName || null,
                    founderContact: newCompany.founderContact || null,
                    valuation: newCompany.valuation ? parseFloat(newCompany.valuation) : null,
                    dealSize: newCompany.dealSize ? parseFloat(newCompany.dealSize) : null,
                    roundSize: newCompany.roundSize ? parseFloat(newCompany.roundSize) : null,
                    roundName: newCompany.roundName || null,
                    pitchDeckUrl,
                    dataRoomUrl: newCompany.dataRoomUrl || null,
                    dealOwner: newCompany.dealOwner || null,
                    oneLiner: newCompany.oneLiner || null,
                    sector: newCompany.sector || null,
                    investmentStage: newCompany.investmentStage || null,
                    rejectedAt: null,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    emailThreads: [],
                  }
                  setCompanies((prev) => [company, ...prev])
                  setShowAddModal(false)
                  setPitchDeckFile(null)
                  fetch("/api/companies", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name: newCompany.name.trim(),
                      website: newCompany.website || undefined,
                      stage: newCompany.stage,
                      founderName: newCompany.founderName || undefined,
                      founderContact: newCompany.founderContact || undefined,
                      valuation: newCompany.valuation || undefined,
                      dealSize: newCompany.dealSize || undefined,
                      roundSize: newCompany.roundSize || undefined,
                      roundName: newCompany.roundName || undefined,
                      dataRoomUrl: newCompany.dataRoomUrl || undefined,
                      pitchDeckUrl: pitchDeckUrl || undefined,
                      dealOwner: newCompany.dealOwner || undefined,
                      oneLiner: newCompany.oneLiner || undefined,
                      sector: newCompany.sector || undefined,
                      investmentStage: newCompany.investmentStage || undefined,
                    }),
                  }).then((res) => {
                    if (res.ok) fetchCompanies()
                  }).catch(console.error)
                }}
                className="p-6 space-y-4"
              >
                {/* Company Name */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#717e92]" />
                    Company Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={newCompany.name}
                    onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                    placeholder="e.g. Acme Corp"
                    required
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                {/* Deal Owner & Pipeline Stage */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Users className="h-3.5 w-3.5 text-[#717e92]" />
                      Deal Owner <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={newCompany.dealOwner}
                      onChange={(e) => setNewCompany({ ...newCompany, dealOwner: e.target.value })}
                      required
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    >
                      <option value="">Select team member...</option>
                      {TEAM_MEMBERS.map((m) => (
                        <option key={m.value} value={m.value}>{m.value}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Layers className="h-3.5 w-3.5 text-[#717e92]" />
                      Pipeline Stage <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={newCompany.stage}
                      onChange={(e) => setNewCompany({ ...newCompany, stage: e.target.value })}
                      required
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    >
                      {PIPELINE_STAGES.map((stage) => (
                        <option key={stage} value={stage}>{STAGE_CONFIG[stage].label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* One Liner */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <FileText className="h-3.5 w-3.5 text-[#717e92]" />
                    One Liner
                  </label>
                  <input
                    type="text"
                    value={newCompany.oneLiner}
                    onChange={(e) => setNewCompany({ ...newCompany, oneLiner: e.target.value })}
                    placeholder="e.g. AI-powered logistics platform"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                {/* Sector & Stage of Investment */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Tag className="h-3.5 w-3.5 text-[#717e92]" />
                      Sector
                    </label>
                    <input
                      type="text"
                      value={newCompany.sector}
                      onChange={(e) => setNewCompany({ ...newCompany, sector: e.target.value })}
                      placeholder="e.g. FinTech, SaaS"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Layers className="h-3.5 w-3.5 text-[#717e92]" />
                      Stage of Investment
                    </label>
                    <select
                      value={newCompany.investmentStage}
                      onChange={(e) => setNewCompany({ ...newCompany, investmentStage: e.target.value })}
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    >
                      <option value="">Select stage...</option>
                      <option value="Pre-Seed">Pre-Seed</option>
                      <option value="Seed">Seed</option>
                      <option value="Series A">Series A</option>
                      <option value="Series B">Series B</option>
                      <option value="Series C">Series C</option>
                      <option value="Series D+">Series D+</option>
                      <option value="Growth">Growth</option>
                    </select>
                  </div>
                </div>

                {/* Website */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#717e92]" />
                    Website
                  </label>
                  <input
                    type="text"
                    value={newCompany.website}
                    onChange={(e) => setNewCompany({ ...newCompany, website: e.target.value })}
                    placeholder="e.g. acme.com"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                {/* Founder */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <User className="h-3.5 w-3.5 text-[#717e92]" />
                      Founder Name
                    </label>
                    <input
                      type="text"
                      value={newCompany.founderName}
                      onChange={(e) => setNewCompany({ ...newCompany, founderName: e.target.value })}
                      placeholder="e.g. John Smith"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Mail className="h-3.5 w-3.5 text-[#717e92]" />
                      Founder Contact
                    </label>
                    <input
                      type="text"
                      value={newCompany.founderContact}
                      onChange={(e) => setNewCompany({ ...newCompany, founderContact: e.target.value })}
                      placeholder="john@acme.com"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                </div>

                {/* Deal Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                      Valuation
                    </label>
                    <input
                      type="number"
                      value={newCompany.valuation}
                      onChange={(e) => setNewCompany({ ...newCompany, valuation: e.target.value })}
                      placeholder="e.g. 50000000"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                      Round Size
                    </label>
                    <input
                      type="number"
                      value={newCompany.roundSize}
                      onChange={(e) => setNewCompany({ ...newCompany, roundSize: e.target.value })}
                      placeholder="e.g. 15000000"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-[#717e92]" />
                    Our Allocation
                  </label>
                  <input
                    type="number"
                    value={newCompany.dealSize}
                    onChange={(e) => setNewCompany({ ...newCompany, dealSize: e.target.value })}
                    placeholder="e.g. 2000000"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                {/* Data Room & Pitch Deck */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Link2 className="h-3.5 w-3.5 text-[#717e92]" />
                      Data Room URL
                    </label>
                    <input
                      type="text"
                      value={newCompany.dataRoomUrl}
                      onChange={(e) => setNewCompany({ ...newCompany, dataRoomUrl: e.target.value })}
                      placeholder="e.g. https://docsend.com/..."
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Upload className="h-3.5 w-3.5 text-[#717e92]" />
                      Pitch Deck
                    </label>
                    <input
                      ref={pitchDeckInputRef}
                      type="file"
                      accept=".pdf,.pptx,.ppt,.key"
                      className="hidden"
                      onChange={(e) => setPitchDeckFile(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      onClick={() => pitchDeckInputRef.current?.click()}
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-left transition-colors hover:bg-[#F9FAFB] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30"
                    >
                      {pitchDeckFile ? (
                        <span className="text-black truncate block">{pitchDeckFile.name}</span>
                      ) : (
                        <span className="text-[#717e92]">Upload file...</span>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
                  >
                    Add to Pipeline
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
