"use client"

import { useState, useRef } from "react"
import { format } from "date-fns"
import {
  FileText, Link2, Upload, ChevronDown,
  ChevronRight, User
} from "lucide-react"
import { getLogoUrl, formatCurrency, STAGE_CONFIG } from "@/lib/utils"
import type { CompanyData } from "./CompanyCard"

interface DealTableProps {
  companies: CompanyData[]
  onCompanyClick: (company: CompanyData) => void
  onUpdate: (id: string, data: Partial<CompanyData>) => void
}

function getStageBadge(stage: string) {
  const config = STAGE_CONFIG[stage as keyof typeof STAGE_CONFIG]
  if (config) {
    return (
      <span className={`text-[10px] font-medium px-2 py-0.5 rounded border whitespace-nowrap ${config.color}`}>
        {config.label.split(" / ")[0]}
      </span>
    )
  }
  if (stage === "PASSED") {
    return (
      <span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-red-500/10 border-red-500/30 text-red-600 whitespace-nowrap">
        Rejected
      </span>
    )
  }
  if (stage === "INVESTED") {
    return (
      <span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-green-500/10 border-green-500/30 text-green-700 whitespace-nowrap">
        Invested
      </span>
    )
  }
  return <span className="text-[10px] text-[#717e92]">{stage}</span>
}

export default function DealTable({ companies, onCompanyClick, onUpdate }: DealTableProps) {
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadCompanyIdRef = useRef<string | null>(null)

  // Filter to active deals (not PASSED or INVESTED)
  const activeDeals = companies.filter(
    (c) => !["PASSED", "INVESTED"].includes(c.stage)
  )

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const companyId = uploadCompanyIdRef.current
    if (!file || !companyId) return

    setUploadingId(companyId)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: formData })
      if (res.ok) {
        const { url } = await res.json()
        onUpdate(companyId, { pitchDeckUrl: url } as Partial<CompanyData>)
      }
    } catch (err) {
      console.error("Upload failed:", err)
    } finally {
      setUploadingId(null)
      uploadCompanyIdRef.current = null
    }
  }

  if (activeDeals.length === 0) {
    return (
      <div className="border border-[#E4E7EC] rounded-xl bg-white p-8 text-center">
        <p className="text-sm text-[#717e92]">No deals in pipeline yet</p>
        <p className="text-xs text-[#717e92] mt-1">Add a company or sync emails to get started</p>
      </div>
    )
  }

  return (
    <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.pptx,.ppt,.key"
        className="hidden"
        onChange={handleUpload}
      />

      <table className="w-full">
        <thead>
          <tr className="border-b border-[#E4E7EC] bg-[#FAFAFA]">
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Company</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Stage</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Round Size</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Valuation</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Founder</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Owner</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Docs</th>
            <th className="text-left text-[11px] font-semibold text-[#717e92] uppercase tracking-wide px-4 py-3">Added</th>
          </tr>
        </thead>
        <tbody>
          {activeDeals.map((company) => (
            <tr
              key={company.id}
              className="border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] cursor-pointer transition-colors"
              onClick={() => onCompanyClick(company)}
            >
              {/* Company */}
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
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
                    {company.domain && (
                      <p className="text-[11px] text-[#717e92] truncate">{company.domain}</p>
                    )}
                  </div>
                </div>
              </td>

              {/* Stage */}
              <td className="px-4 py-3">
                {getStageBadge(company.stage)}
              </td>

              {/* Round Size */}
              <td className="px-4 py-3">
                <span className="text-sm text-black">
                  {company.roundSize ? formatCurrency(company.roundSize) : "—"}
                </span>
              </td>

              {/* Valuation */}
              <td className="px-4 py-3">
                <span className="text-sm text-black">
                  {company.valuation ? formatCurrency(company.valuation) : "—"}
                </span>
              </td>

              {/* Founder */}
              <td className="px-4 py-3">
                <div className="min-w-0">
                  {company.founderName ? (
                    <>
                      <p className="text-sm text-black truncate">{company.founderName}</p>
                      {company.founderContact && (
                        <p className="text-[11px] text-[#717e92] truncate">{company.founderContact}</p>
                      )}
                    </>
                  ) : company.contactName ? (
                    <>
                      <p className="text-sm text-black truncate">{company.contactName}</p>
                      {company.contactEmail && (
                        <p className="text-[11px] text-[#717e92] truncate">{company.contactEmail}</p>
                      )}
                    </>
                  ) : (
                    <span className="text-sm text-[#717e92]">—</span>
                  )}
                </div>
              </td>

              {/* Owner */}
              <td className="px-4 py-3">
                <span className="text-sm text-black">
                  {company.dealOwner || "—"}
                </span>
              </td>

              {/* Docs */}
              <td className="px-4 py-3">
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {company.pitchDeckUrl ? (
                    <a
                      href={company.pitchDeckUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[11px] font-medium text-black hover:underline"
                    >
                      <FileText className="h-3 w-3 text-[#717e92]" />
                      Deck
                    </a>
                  ) : (
                    <button
                      onClick={() => {
                        uploadCompanyIdRef.current = company.id
                        fileInputRef.current?.click()
                      }}
                      disabled={uploadingId === company.id}
                      className="flex items-center gap-1 text-[11px] text-[#717e92] hover:text-black transition-colors"
                    >
                      <Upload className="h-3 w-3" />
                      {uploadingId === company.id ? "..." : "Upload"}
                    </button>
                  )}
                  {company.dataRoomUrl && (
                    <a
                      href={company.dataRoomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[11px] font-medium text-black hover:underline"
                    >
                      <Link2 className="h-3 w-3 text-[#717e92]" />
                      Room
                    </a>
                  )}
                </div>
              </td>

              {/* Added */}
              <td className="px-4 py-3">
                <span className="text-sm text-[#717e92] whitespace-nowrap">
                  {format(new Date(company.createdAt), "MMM d")}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Rejected deals collapsible section
interface RejectedDealsProps {
  companies: CompanyData[]
  onCompanyClick: (company: CompanyData) => void
}

export function RejectedDeals({ companies, onCompanyClick }: RejectedDealsProps) {
  const [expanded, setExpanded] = useState(false)

  const rejected = companies
    .filter((c) => c.stage === "PASSED")
    .sort((a, b) => {
      const dateA = a.rejectedAt ? new Date(a.rejectedAt).getTime() : new Date(a.updatedAt).getTime()
      const dateB = b.rejectedAt ? new Date(b.rejectedAt).getTime() : new Date(b.updatedAt).getTime()
      return dateB - dateA
    })

  if (rejected.length === 0) return null

  return (
    <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-[#F9FAFB] transition-colors"
      >
        <div className="flex items-center gap-2">
          {expanded ? <ChevronDown className="h-4 w-4 text-[#717e92]" /> : <ChevronRight className="h-4 w-4 text-[#717e92]" />}
          <h2 className="text-sm font-bold text-black uppercase tracking-wide">Rejected Deals</h2>
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500/10 px-1.5 text-[11px] font-medium text-red-600">
            {rejected.length}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-[#E4E7EC]">
          {rejected.map((company) => (
            <div
              key={company.id}
              className="flex items-center gap-4 px-5 py-3 border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] cursor-pointer transition-colors"
              onClick={() => onCompanyClick(company)}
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

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-black truncate">{company.name}</p>
                {company.domain && (
                  <p className="text-[11px] text-[#717e92]">{company.domain}</p>
                )}
              </div>

              {company.founderName && (
                <div className="hidden md:flex items-center gap-1 text-xs text-[#717e92]">
                  <User className="h-3 w-3" />
                  {company.founderName}
                </div>
              )}

              <div className="flex-shrink-0">
                <p className="text-xs text-[#717e92]">
                  {company.rejectedAt
                    ? format(new Date(company.rejectedAt), "MMM d, yyyy")
                    : format(new Date(company.updatedAt), "MMM d, yyyy")}
                </p>
              </div>

              <span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-red-500/10 border-red-500/30 text-red-600 flex-shrink-0">
                Rejected
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
