"use client"

import { formatCurrency } from "@/lib/utils"

interface FundingBadgeProps {
  roundType: string | null
  amount: number | null
  date?: string | null
}

const ROUND_COLORS: Record<string, string> = {
  Seed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20",
  "Pre-Seed": "bg-teal-500/15 text-teal-300 border-teal-500/20",
  "Series A": "bg-blue-500/15 text-blue-300 border-blue-500/20",
  "Series B": "bg-violet-500/15 text-violet-300 border-violet-500/20",
  "Series C": "bg-purple-500/15 text-purple-300 border-purple-500/20",
  "Series D": "bg-pink-500/15 text-pink-300 border-pink-500/20",
}

export default function FundingBadge({ roundType, amount }: FundingBadgeProps) {
  if (!roundType) {
    return (
      <span className="inline-flex items-center rounded-md border border-[#E4E7EC] bg-[#F3F3F3] px-2 py-0.5 text-xs text-[#717e92]">
        No data
      </span>
    )
  }

  const colorClass = ROUND_COLORS[roundType] || "bg-slate-500/15 text-slate-300 border-slate-500/20"

  return (
    <div className="flex items-center gap-2">
      <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${colorClass}`}>
        {roundType}
      </span>
      {amount && (
        <span className="text-xs text-[#717e92]">{formatCurrency(amount)}</span>
      )}
    </div>
  )
}
