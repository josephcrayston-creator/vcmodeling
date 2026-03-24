"use client"

import { format } from "date-fns"
import { ExternalLink, MoreHorizontal } from "lucide-react"
import { getLogoUrl } from "@/lib/utils"

export interface GuestData {
  id: string
  name: string
  title: string | null
  company: string | null
  website: string | null
  domain: string | null
  email: string | null
  topic: string | null
  notes: string | null
  stage: string
  podcast: string
  createdAt: string
  updatedAt: string
}

interface GuestCardProps {
  guest: GuestData
  onClick: () => void
}

export default function GuestCard({ guest, onClick }: GuestCardProps) {
  return (
    <div
      className="glass-card rounded-xl p-4 cursor-pointer group"
      onClick={onClick}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center">
          {guest.domain ? (
            <img
              src={getLogoUrl(guest.domain)}
              alt={guest.name}
              className="h-10 w-10 object-contain"
              onError={(e) => {
                const target = e.target as HTMLImageElement
                target.style.display = "none"
                target.parentElement!.innerHTML = `<span class="text-xs font-bold text-black">${guest.name.charAt(0).toUpperCase()}</span>`
              }}
            />
          ) : (
            <span className="text-xs font-bold text-black">
              {guest.name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-black truncate">
              {guest.name}
            </h3>
            <button
              onClick={(e) => { e.stopPropagation() }}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[#F3F3F3]"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-[#717e92]" />
            </button>
          </div>

          {(guest.title || guest.company) && (
            <p className="text-xs text-[#717e92] mt-0.5 truncate">
              {[guest.title, guest.company].filter(Boolean).join(" at ")}
            </p>
          )}

          {guest.topic && (
            <p className="text-xs text-[#717e92] mt-1 line-clamp-2">
              {guest.topic}
            </p>
          )}

          <div className="flex items-center gap-3 mt-2.5 flex-wrap">
            <span className="text-[10px] font-medium text-[#717e92] bg-[#F3F3F3] px-1.5 py-0.5 rounded">
              {guest.podcast}
            </span>
            <span className="text-[11px] text-[#717e92]">
              {format(new Date(guest.updatedAt), "MMM d")}
            </span>
            {guest.website && (
              <a
                href={guest.website.startsWith("http") ? guest.website : `https://${guest.website}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[11px] text-black hover:text-black flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="h-3 w-3" />
                Website
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
