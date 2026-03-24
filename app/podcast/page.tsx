"use client"

import { useState, useEffect, useRef } from "react"
import { Plus, X, User, Mail, Briefcase, Globe, MessageSquare, ChevronDown, Mic, Layers } from "lucide-react"
import PodcastBoard from "@/components/podcast/PodcastBoard"
import PodcastCalendar from "@/components/podcast/PodcastCalendar"
import { PODCASTS, PODCAST_OPTIONS, PODCAST_STAGES, PODCAST_STAGE_CONFIG } from "@/lib/utils"
import type { GuestData } from "@/components/podcast/GuestCard"

export default function PodcastPage() {
  const [guests, setGuests] = useState<GuestData[]>([])
  const [selectedPodcast, setSelectedPodcast] = useState("ALL")
  const [showDropdown, setShowDropdown] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newGuest, setNewGuest] = useState({ name: "", title: "", company: "", website: "", email: "", topic: "", podcast: "20VC", stage: "PROSPECTIVE" })
  const nameInputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const fetchGuests = async () => {
    try {
      const params = selectedPodcast !== "ALL" ? `?podcast=${encodeURIComponent(selectedPodcast)}` : ""
      const res = await fetch(`/api/podcast${params}`)
      if (res.ok) {
        setGuests(await res.json())
      } else {
        setGuests([])
      }
    } catch {
      setGuests([])
    }
  }

  useEffect(() => {
    fetchGuests()
  }, [selectedPodcast])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const currentLabel = PODCASTS.find((p) => p.value === selectedPodcast)?.label || "All Podcasts"

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {/* Podcast dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-[#F9FAFB] transition-colors"
            >
              <Mic className="h-4 w-4 text-[#717e92]" />
              {currentLabel}
              <ChevronDown className={`h-4 w-4 text-[#717e92] transition-transform ${showDropdown ? "rotate-180" : ""}`} />
            </button>
            {showDropdown && (
              <div className="absolute left-0 top-full mt-1 z-40 w-56 rounded-xl border border-[#E4E7EC] bg-white shadow-lg py-1">
                {PODCASTS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => {
                      setSelectedPodcast(p.value)
                      setShowDropdown(false)
                    }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                      selectedPodcast === p.value
                        ? "bg-[#F3F3F3] font-semibold text-black"
                        : "text-[#717e92] hover:bg-[#F9FAFB] hover:text-black"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="text-sm text-[#717e92]">
            {guests.length} guest{guests.length !== 1 ? "s" : ""} in pipeline
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setNewGuest({ name: "", title: "", company: "", website: "", email: "", topic: "", podcast: selectedPodcast !== "ALL" ? selectedPodcast : "20VC", stage: "PROSPECTIVE" })
              setShowAddModal(true)
              setTimeout(() => nameInputRef.current?.focus(), 100)
            }}
            className="flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Guest
          </button>
        </div>
      </div>

      <PodcastBoard initialGuests={guests} />

      {/* Calendar */}
      <div className="mt-8">
        <PodcastCalendar />
      </div>


      {/* Add Guest Modal */}
      {showAddModal && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
            <div className="glass rounded-2xl border border-[#E4E7EC] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <h2 className="text-base font-semibold text-black">Add Guest</h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-[#717e92] hover:bg-[#F3F3F3] hover:text-black transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newGuest.name.trim()) return
                  const domain = newGuest.website
                    ? newGuest.website.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
                    : null
                  const guest: GuestData = {
                    id: `manual-${Date.now()}`,
                    name: newGuest.name.trim(),
                    title: newGuest.title || null,
                    company: newGuest.company || null,
                    website: newGuest.website || null,
                    domain,
                    email: newGuest.email || null,
                    topic: newGuest.topic || null,
                    notes: null,
                    stage: newGuest.stage,
                    podcast: newGuest.podcast,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  }
                  setGuests((prev) => [guest, ...prev])
                  fetch("/api/podcast", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name: newGuest.name.trim(),
                      title: newGuest.title || undefined,
                      company: newGuest.company || undefined,
                      website: newGuest.website || undefined,
                      email: newGuest.email || undefined,
                      topic: newGuest.topic || undefined,
                      podcast: newGuest.podcast,
                      stage: newGuest.stage,
                    }),
                  }).then((res) => {
                    if (res.ok) fetchGuests()
                  }).catch(console.error)
                  setShowAddModal(false)
                }}
                className="p-6 space-y-4"
              >
                {/* Podcast selector */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Mic className="h-3.5 w-3.5 text-[#717e92]" />
                    Podcast <span className="text-red-400">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {PODCAST_OPTIONS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setNewGuest({ ...newGuest, podcast: p.value })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          newGuest.podcast === p.value
                            ? "bg-black text-white"
                            : "bg-[#F3F3F3] text-[#717e92] hover:bg-[#E4E7EC]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pipeline Stage */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Layers className="h-3.5 w-3.5 text-[#717e92]" />
                    Pipeline Stage <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={newGuest.stage}
                    onChange={(e) => setNewGuest({ ...newGuest, stage: e.target.value })}
                    required
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  >
                    {PODCAST_STAGES.map((stage) => (
                      <option key={stage} value={stage}>{PODCAST_STAGE_CONFIG[stage].label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <User className="h-3.5 w-3.5 text-[#717e92]" />
                    Guest Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={newGuest.name}
                    onChange={(e) => setNewGuest({ ...newGuest, name: e.target.value })}
                    placeholder="e.g. Marc Andreessen"
                    required
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-[#717e92]" />
                      Title
                    </label>
                    <input
                      type="text"
                      value={newGuest.title}
                      onChange={(e) => setNewGuest({ ...newGuest, title: e.target.value })}
                      placeholder="e.g. CEO"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                      <Briefcase className="h-3.5 w-3.5 text-[#717e92]" />
                      Company
                    </label>
                    <input
                      type="text"
                      value={newGuest.company}
                      onChange={(e) => setNewGuest({ ...newGuest, company: e.target.value })}
                      placeholder="e.g. a16z"
                      className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#717e92]" />
                    Website
                  </label>
                  <input
                    type="text"
                    value={newGuest.website}
                    onChange={(e) => setNewGuest({ ...newGuest, website: e.target.value })}
                    placeholder="e.g. a16z.com"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#717e92]" />
                    Email
                  </label>
                  <input
                    type="email"
                    value={newGuest.email}
                    onChange={(e) => setNewGuest({ ...newGuest, email: e.target.value })}
                    placeholder="marc@a16z.com"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#717e92] mb-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-[#717e92]" />
                    Episode Topic
                  </label>
                  <textarea
                    value={newGuest.topic}
                    onChange={(e) => setNewGuest({ ...newGuest, topic: e.target.value })}
                    placeholder="What would you discuss with this guest?"
                    className="w-full rounded-lg bg-white border border-[#E4E7EC] px-3 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30 focus:border-black/30 transition-colors resize-none h-20"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F3F3F3] px-4 py-2.5 text-sm font-medium text-[#717e92] hover:bg-[#F3F3F3] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 transition-colors"
                  >
                    Add Guest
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
