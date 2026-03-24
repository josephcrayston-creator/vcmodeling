import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function extractDomain(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url.startsWith("http") ? url : `https://${url}`)
    return parsed.hostname.replace("www.", "")
  } catch {
    return null
  }
}

export function getLogoUrl(domain: string | null | undefined): string {
  if (!domain) return "/placeholder-logo.svg"
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
}

export function formatCurrency(amount: number | null | undefined): string {
  if (!amount) return "—"
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1)}B`
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`
  return `$${amount.toFixed(0)}`
}

export const STAGE_CONFIG = {
  INBOX: { label: "First Contact Made", color: "bg-slate-500/20 border-slate-500/30", dot: "#94a3b8" },
  REVIEWED: { label: "Reviewed", color: "bg-blue-500/20 border-blue-500/30", dot: "#3b82f6" },
  MET: { label: "Met With", color: "bg-violet-500/20 border-violet-500/30", dot: "#8b5cf6" },
  DUE_DILIGENCE: { label: "Due Diligence", color: "bg-amber-500/20 border-amber-500/30", dot: "#f59e0b" },
  CONTENTION: { label: "Deals in Contention", color: "bg-orange-500/20 border-orange-500/30", dot: "#f97316" },
  INVEST: { label: "Invest", color: "bg-green-500/20 border-green-500/30", dot: "#22c55e" },
} as const

export type Stage = keyof typeof STAGE_CONFIG | "PASSED" | "INVESTED"

export const PIPELINE_STAGES = ["INBOX", "REVIEWED", "MET", "DUE_DILIGENCE", "CONTENTION", "INVEST"] as const

export const TEAM_MEMBERS = [
  { value: "Charlie Stebbings", initials: "CS" },
  { value: "Harry Stebbings", initials: "HS" },
  { value: "Kieran Hill", initials: "KH" },
  { value: "Paul Bonnet", initials: "PB" },
  { value: "Alexandre Dewez", initials: "AD" },
  { value: "Julien Codorniou", initials: "JC" },
  { value: "Kitty Mayo", initials: "KM" },
] as const

export const FUND_VEHICLES = [
  { value: "Fund 1", label: "Fund 1" },
  { value: "Fund 2", label: "Fund 2" },
  { value: "Fund 3", label: "Fund 3" },
  { value: "Project Europe", label: "Project Europe" },
  { value: "Syndicates", label: "Syndicates" },
  { value: "Angel Investments", label: "Angel Investments" },
] as const

export const PODCAST_STAGE_CONFIG = {
  PROSPECTIVE: { label: "Prospective Guest" },
  RESPONDED: { label: "Responded" },
  IMPENDING: { label: "Impending Interview" },
  SHOT: { label: "Shot" },
  EDITED: { label: "Edited" },
  PUBLISHED: { label: "Published" },
} as const

export const PODCAST_STAGES = [
  "PROSPECTIVE", "RESPONDED", "IMPENDING", "SHOT", "EDITED", "PUBLISHED",
] as const

export const PODCASTS = [
  { value: "ALL", label: "All Podcasts" },
  { value: "20VC", label: "20VC" },
  { value: "20Sales", label: "20Sales" },
  { value: "20Product", label: "20Product" },
  { value: "20Growth", label: "20Growth" },
  { value: "The Memo", label: "The Memo" },
  { value: "Business of Sport", label: "Business of Sport" },
] as const

export const PODCAST_OPTIONS = PODCASTS.filter((p) => p.value !== "ALL")
