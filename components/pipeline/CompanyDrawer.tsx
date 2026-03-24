"use client"

import { useState, useRef, useEffect } from "react"
import { format } from "date-fns"
import {
  X, ExternalLink, Mail, User, Calendar, FileText,
  Archive, TrendingUp, Save, MessageSquare, DollarSign,
  Upload, Link2, Trash2, Pencil, Check
} from "lucide-react"
import { getLogoUrl, formatCurrency, STAGE_CONFIG, TEAM_MEMBERS } from "@/lib/utils"
import type { CompanyData } from "./CompanyCard"

interface CompanyDrawerProps {
  company: CompanyData | null
  open: boolean
  onClose: () => void
  onUpdate: (id: string, data: Partial<CompanyData>) => void
  onPass: (id: string) => void
  onInvest: (id: string) => void
}

export default function CompanyDrawer({
  company, open, onClose, onUpdate, onPass, onInvest,
}: CompanyDrawerProps) {
  const [notes, setNotes] = useState(company?.notes || "")
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editData, setEditData] = useState({
    name: "",
    website: "",
    oneLiner: "",
    sector: "",
    investmentStage: "",
    founderName: "",
    founderContact: "",
    dealOwner: "",
    roundName: "",
    valuation: "",
    roundSize: "",
    dealSize: "",
    dataRoomUrl: "",
  })
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (company) {
      setNotes(company.notes || "")
      setEditData({
        name: company.name || "",
        website: company.website || "",
        oneLiner: company.oneLiner || "",
        sector: company.sector || "",
        investmentStage: company.investmentStage || "",
        founderName: company.founderName || "",
        founderContact: company.founderContact || "",
        dealOwner: company.dealOwner || "",
        roundName: company.roundName || "",
        valuation: company.valuation ? String(company.valuation) : "",
        roundSize: company.roundSize ? String(company.roundSize) : "",
        dealSize: company.dealSize ? String(company.dealSize) : "",
        dataRoomUrl: company.dataRoomUrl || "",
      })
      setEditing(false)
    }
  }, [company])

  if (!company) return null

  const handleSaveNotes = async () => {
    setSaving(true)
    await onUpdate(company.id, { notes })
    setSaving(false)
  }

  const handleSaveEdit = async () => {
    setSaving(true)
    await onUpdate(company.id, {
      name: editData.name.trim() || company.name,
      website: editData.website || null,
      oneLiner: editData.oneLiner || null,
      sector: editData.sector || null,
      investmentStage: editData.investmentStage || null,
      founderName: editData.founderName || null,
      founderContact: editData.founderContact || null,
      dealOwner: editData.dealOwner || null,
      roundName: editData.roundName || null,
      valuation: editData.valuation ? parseFloat(editData.valuation) : null,
      roundSize: editData.roundSize ? parseFloat(editData.roundSize) : null,
      dealSize: editData.dealSize ? parseFloat(editData.dealSize) : null,
      dataRoomUrl: editData.dataRoomUrl || null,
    } as Partial<CompanyData>)
    setSaving(false)
    setEditing(false)
  }

  const handleUploadPitchDeck = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: formData })
      if (res.ok) {
        const { url } = await res.json()
        await onUpdate(company.id, { pitchDeckUrl: url } as Partial<CompanyData>)
      }
    } catch (err) {
      console.error("Upload failed:", err)
    } finally {
      setUploading(false)
    }
  }

  const stageConfig = STAGE_CONFIG[company.stage as keyof typeof STAGE_CONFIG]

  const inputClass = "w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
  const selectClass = "w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"

  return (
    <>
      <div
        className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
        <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-[#E4E7EC] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E4E7EC] p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-[#F3F3F3] overflow-hidden flex items-center justify-center">
                {company.domain ? (
                  <img
                    src={getLogoUrl(company.domain)}
                    alt={company.name}
                    className="h-12 w-12 object-contain"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      target.style.display = "none"
                      target.parentElement!.innerHTML = `<span class="text-lg font-bold text-black">${company.name.charAt(0)}</span>`
                    }}
                  />
                ) : (
                  <span className="text-lg font-bold text-black">
                    {company.name.charAt(0)}
                  </span>
                )}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-black">{company.name}</h2>
                <div className="flex items-center gap-2">
                  {company.website && (
                    <a
                      href={company.website.startsWith("http") ? company.website : `https://${company.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[#717e92] hover:text-black flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {company.domain || company.website}
                    </a>
                  )}
                  {stageConfig && (
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${stageConfig.color}`}>
                      {stageConfig.label.split(" / ")[0]}
                    </span>
                  )}
                  {company.stage === "PASSED" && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-red-500/10 border-red-500/30 text-red-600">
                      Rejected
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  if (editing) {
                    handleSaveEdit()
                  } else {
                    setEditing(true)
                  }
                }}
                className={`rounded-lg p-2 transition-colors ${editing ? "text-black bg-emerald-50 hover:bg-emerald-100" : "text-[#717e92] hover:bg-[#F3F3F3] hover:text-black"}`}
                title={editing ? "Save changes" : "Edit deal"}
              >
                {editing ? <Check className="h-5 w-5 text-emerald-600" /> : <Pencil className="h-4 w-4" />}
              </button>
              <button
                onClick={() => { setEditing(false); onClose() }}
                className="rounded-lg p-2 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {editing ? (
              /* ── EDIT MODE ── */
              <>
                {/* Company Info */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Company Info</h3>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Company Name</label>
                    <input type="text" value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Website</label>
                    <input type="text" value={editData.website} onChange={(e) => setEditData({ ...editData, website: e.target.value })} placeholder="e.g. acme.com" className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">One Liner</label>
                    <input type="text" value={editData.oneLiner} onChange={(e) => setEditData({ ...editData, oneLiner: e.target.value })} placeholder="e.g. AI-powered logistics" className={inputClass} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Sector</label>
                      <input type="text" value={editData.sector} onChange={(e) => setEditData({ ...editData, sector: e.target.value })} placeholder="e.g. FinTech" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Investment Stage</label>
                      <select value={editData.investmentStage} onChange={(e) => setEditData({ ...editData, investmentStage: e.target.value })} className={selectClass}>
                        <option value="">Select...</option>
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
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Deal Owner</label>
                    <select value={editData.dealOwner} onChange={(e) => setEditData({ ...editData, dealOwner: e.target.value })} className={selectClass}>
                      <option value="">Select...</option>
                      {TEAM_MEMBERS.map((m) => (
                        <option key={m.value} value={m.value}>{m.value}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Deal Info */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Deal Info</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Valuation</label>
                      <input type="number" value={editData.valuation} onChange={(e) => setEditData({ ...editData, valuation: e.target.value })} placeholder="e.g. 50000000" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Round Size</label>
                      <input type="number" value={editData.roundSize} onChange={(e) => setEditData({ ...editData, roundSize: e.target.value })} placeholder="e.g. 15000000" className={inputClass} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Our Allocation</label>
                      <input type="number" value={editData.dealSize} onChange={(e) => setEditData({ ...editData, dealSize: e.target.value })} placeholder="e.g. 2000000" className={inputClass} />
                    </div>
                  </div>
                </div>

                {/* Contact */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Founder</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Name</label>
                      <input type="text" value={editData.founderName} onChange={(e) => setEditData({ ...editData, founderName: e.target.value })} placeholder="e.g. John Smith" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Contact</label>
                      <input type="text" value={editData.founderContact} onChange={(e) => setEditData({ ...editData, founderContact: e.target.value })} placeholder="john@acme.com" className={inputClass} />
                    </div>
                  </div>
                </div>

                {/* Data Room */}
                <div className="glass rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-medium text-black">Documents</h3>
                  <div>
                    <label className="text-[11px] text-[#717e92] uppercase tracking-wide">Data Room URL</label>
                    <input type="text" value={editData.dataRoomUrl} onChange={(e) => setEditData({ ...editData, dataRoomUrl: e.target.value })} placeholder="e.g. https://docsend.com/..." className={inputClass} />
                  </div>
                </div>

                {/* Save / Cancel buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => setEditing(false)}
                    className="flex-1 rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#E4E7EC] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={saving}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </>
            ) : (
              /* ── VIEW MODE ── */
              <>
                {/* One Liner */}
                {company.oneLiner && (
                  <p className="text-sm text-[#717e92] italic">{company.oneLiner}</p>
                )}

                {/* Deal Info */}
                {(company.valuation || company.dealSize || company.roundSize || company.dealOwner || company.sector || company.investmentStage) && (
                  <div className="glass rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <DollarSign className="h-4 w-4 text-black" />
                      <h3 className="text-sm font-medium text-black">Deal Info</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {company.valuation && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Valuation</p>
                          <p className="text-sm font-medium text-black">{formatCurrency(company.valuation)}</p>
                        </div>
                      )}
                      {company.roundSize && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Round Size</p>
                          <p className="text-sm font-medium text-black">{formatCurrency(company.roundSize)}</p>
                        </div>
                      )}
                      {company.dealSize && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Our Allocation</p>
                          <p className="text-sm font-medium text-black">{formatCurrency(company.dealSize)}</p>
                        </div>
                      )}
                      {company.dealOwner && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Deal Owner</p>
                          <p className="text-sm font-medium text-black">{company.dealOwner}</p>
                        </div>
                      )}
                      {company.sector && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Sector</p>
                          <p className="text-sm font-medium text-black">{company.sector}</p>
                        </div>
                      )}
                      {company.investmentStage && (
                        <div>
                          <p className="text-[11px] text-[#717e92] uppercase tracking-wide">Investment Stage</p>
                          <p className="text-sm font-medium text-black">{company.investmentStage}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* AI Summary */}
                {company.emailSummary && (
                  <div className="glass rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="h-4 w-4 text-black" />
                      <h3 className="text-sm font-medium text-black">AI Summary</h3>
                    </div>
                    <p className="text-sm text-[#717e92] leading-relaxed">{company.emailSummary}</p>
                  </div>
                )}

                {/* Founder & Contact */}
                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium text-black mb-3">Contact</h3>
                  <div className="space-y-2">
                    {company.founderName && (
                      <div className="flex items-center gap-2 text-sm text-[#717e92]">
                        <User className="h-3.5 w-3.5 text-[#717e92]" />
                        <span className="font-medium text-black">{company.founderName}</span>
                        <span className="text-[11px]">(Founder)</span>
                      </div>
                    )}
                    {company.founderContact && (
                      <div className="flex items-center gap-2 text-sm text-[#717e92]">
                        <Mail className="h-3.5 w-3.5 text-[#717e92]" />
                        {company.founderContact}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-sm text-[#717e92]">
                      <Calendar className="h-3.5 w-3.5 text-[#717e92]" />
                      Added {format(new Date(company.createdAt), "MMM d, yyyy")}
                    </div>
                  </div>
                </div>

                {/* Documents */}
                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium text-black mb-3">Documents</h3>
                  <div className="space-y-2">
                    {company.pitchDeckUrl ? (
                      <a
                        href={company.pitchDeckUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-black hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#717e92]" />
                        Pitch Deck
                        <ExternalLink className="h-3 w-3 text-[#717e92]" />
                      </a>
                    ) : (
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="flex items-center gap-2 text-sm text-[#717e92] hover:text-black transition-colors"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {uploading ? "Uploading..." : "Upload Pitch Deck"}
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.pptx,.ppt,.key"
                      className="hidden"
                      onChange={handleUploadPitchDeck}
                    />

                    {company.dataRoomUrl ? (
                      <a
                        href={company.dataRoomUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-black hover:underline"
                      >
                        <Link2 className="h-3.5 w-3.5 text-[#717e92]" />
                        Data Room
                        <ExternalLink className="h-3 w-3 text-[#717e92]" />
                      </a>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-[#717e92]">
                        <Link2 className="h-3.5 w-3.5" />
                        No data room link
                      </p>
                    )}
                  </div>
                </div>

                {/* Email Threads */}
                {company.emailThreads.length > 0 && (
                  <div className="glass rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <FileText className="h-4 w-4 text-black" />
                      <h3 className="text-sm font-medium text-black">Email Threads</h3>
                    </div>
                    <div className="space-y-3">
                      {company.emailThreads.map((thread) => (
                        <div key={thread.id} className="border-l-2 border-black/20 pl-3">
                          <p className="text-sm font-medium text-black">{thread.subject}</p>
                          {thread.snippet && (
                            <p className="text-xs text-[#717e92] mt-0.5 line-clamp-2">{thread.snippet}</p>
                          )}
                          <p className="text-xs text-[#717e92] mt-1">
                            {format(new Date(thread.receivedAt), "MMM d, yyyy 'at' h:mm a")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div className="glass rounded-xl p-4">
                  <h3 className="text-sm font-medium text-black mb-3">Notes</h3>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add notes about this deal..."
                    className="w-full h-32 bg-white border border-[#E4E7EC] rounded-lg px-3 py-2 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 resize-none"
                  />
                  <button
                    onClick={handleSaveNotes}
                    disabled={saving}
                    className="mt-2 flex items-center gap-2 rounded-lg bg-black/5 px-3 py-1.5 text-xs font-medium text-black hover:bg-black/10 transition-colors disabled:opacity-50"
                  >
                    <Save className="h-3 w-3" />
                    {saving ? "Saving..." : "Save Notes"}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Actions */}
          {!editing && (
            <div className="border-t border-[#E4E7EC] p-6 flex gap-3">
              {company.stage !== "PASSED" && (
                <>
                  <button
                    onClick={() => onPass(company.id)}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:text-red-600 hover:border-red-200 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                    Reject
                  </button>
                  <button
                    onClick={() => onInvest(company.id)}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
                  >
                    <TrendingUp className="h-4 w-4" />
                    Invest
                  </button>
                </>
              )}
              {company.stage === "PASSED" && (
                <button
                  onClick={() => onUpdate(company.id, { stage: "INBOX" } as Partial<CompanyData>)}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
                >
                  <Archive className="h-4 w-4" />
                  Restore to Pipeline
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
