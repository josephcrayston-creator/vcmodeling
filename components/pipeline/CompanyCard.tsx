"use client"

import { format } from "date-fns"
import { ExternalLink } from "lucide-react"
import { getLogoUrl, formatCurrency, STAGE_CONFIG } from "@/lib/utils"

export interface CompanyData {
  id: string
  name: string
  website: string | null
  domain: string | null
  contactName: string | null
  contactEmail: string | null
  emailSummary: string | null
  stage: string
  notes: string | null
  founderName: string | null
  founderContact: string | null
  valuation: number | null
  dealSize: number | null
  roundSize: number | null
  roundName: string | null
  pitchDeckUrl: string | null
  dataRoomUrl: string | null
  dealOwner: string | null
  oneLiner: string | null
  sector: string | null
  investmentStage: string | null
  rejectedAt: string | null
  createdAt: string
  updatedAt: string
  emailThreads: Array<{
    id: string
    subject: string
    snippet: string | null
    receivedAt: string
  }>
}

interface CompanyCardProps {
  company: CompanyData
  onClick: () => void
}

export default function CompanyCard({ company, onClick }: CompanyCardProps) {
  const stageConfig = STAGE_CONFIG[company.stage as keyof typeof STAGE_CONFIG]

  return (
    <div
      className="glass-card rounded-xl p-3.5 cursor-pointer group"
      onClick={onClick}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 h-9 w-9 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center">
          {company.domain ? (
            <img
              src={getLogoUrl(company.domain)}
              alt={company.name}
              className="h-9 w-9 object-contain"
              onError={(e) => {
                const target = e.target as HTMLImageElement
                target.style.display = "none"
                target.parentElement!.innerHTML = `<span class="text-xs font-bold text-black">${company.name.charAt(0).toUpperCase()}</span>`
              }}
            />
          ) : (
            <span className="text-xs font-bold text-black">
              {company.name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-black truncate">
            {company.name}
          </h3>

          {company.roundName && (
            <p className="text-[11px] text-[#717e92] mt-0.5">
              {company.roundName}{company.roundSize ? ` · ${formatCurrency(company.roundSize)}` : ""}
            </p>
          )}

          {!company.roundName && company.emailSummary && (
            <p className="text-[11px] text-[#717e92] mt-0.5 line-clamp-1">
              {company.emailSummary}
            </p>
          )}

          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {stageConfig && (
              <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${stageConfig.color}`}>
                {stageConfig.label.split(" / ")[0]}
              </span>
            )}
            {company.dealOwner && (
              <span className="text-[10px] font-medium text-[#717e92]">
                {company.dealOwner.split(" ")[0]}
              </span>
            )}
            {company.valuation && (
              <span className="text-[10px] text-[#717e92]">
                {formatCurrency(company.valuation)}
              </span>
            )}
            <span className="text-[10px] text-[#717e92]">
              {format(new Date(company.updatedAt), "MMM d")}
            </span>
            {company.website && (
              <a
                href={company.website.startsWith("http") ? company.website : `https://${company.website}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[10px] text-black hover:text-black flex items-center gap-0.5"
              >
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
