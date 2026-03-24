"use client"

import { useState, useEffect } from "react"
import { RefreshCw, ExternalLink, Newspaper, Building2, Mic, Clock, Bookmark, TrendingUp } from "lucide-react"
import { cn, getLogoUrl } from "@/lib/utils"
import { formatDistanceToNow } from "date-fns"

interface NewsArticle {
  id: string
  title: string
  url: string
  source: string | null
  publishedAt: string | null
  snippet: string | null
  companyName: string | null
  category: string
  saved: boolean
  roundAnnouncement: boolean
  roundDetails: string | null
  createdAt: string
}

type FilterCategory = "ALL" | "PORTFOLIO" | "PODCAST" | "SAVED" | "ROUNDS"

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [filter, setFilter] = useState<FilterCategory>("ALL")
  const [search, setSearch] = useState("")

  const fetchNews = async () => {
    try {
      const res = await fetch("/api/news")
      if (res.ok) {
        setArticles(await res.json())
      }
    } catch (err) {
      console.error("Failed to fetch news:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNews()
  }, [])

  const toggleSave = async (id: string, currentSaved: boolean) => {
    try {
      const res = await fetch("/api/news", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, saved: !currentSaved }),
      })
      if (res.ok) {
        setArticles((prev) =>
          prev.map((a) => (a.id === id ? { ...a, saved: !currentSaved } : a))
        )
      }
    } catch (err) {
      console.error("Failed to toggle save:", err)
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await fetch("/api/news", { method: "POST" })
      if (res.ok) {
        const data = await res.json()
        setArticles(data.articles || [])
      }
    } catch (err) {
      console.error("Failed to sync news:", err)
    } finally {
      setSyncing(false)
    }
  }

  const filtered = articles.filter((a) => {
    if (filter === "SAVED" && !a.saved) return false
    if (filter === "ROUNDS" && !a.roundAnnouncement) return false
    if (filter !== "ALL" && filter !== "SAVED" && filter !== "ROUNDS" && a.category !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      return (
        a.title.toLowerCase().includes(q) ||
        a.companyName?.toLowerCase().includes(q) ||
        a.source?.toLowerCase().includes(q)
      )
    }
    return true
  })

  const portfolioCount = articles.filter((a) => a.category === "PORTFOLIO").length
  const podcastCount = articles.filter((a) => a.category === "PODCAST").length
  const savedCount = articles.filter((a) => a.saved).length
  const roundAnnouncements = articles.filter((a) => a.roundAnnouncement && a.category === "PORTFOLIO")

  // Group articles by date
  const groupByDate = (items: NewsArticle[]) => {
    const groups: Record<string, NewsArticle[]> = {}
    for (const article of items) {
      const date = article.publishedAt
        ? new Date(article.publishedAt).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
        : "Unknown Date"
      if (!groups[date]) groups[date] = []
      groups[date].push(article)
    }
    return groups
  }

  const grouped = groupByDate(filtered)

  return (
    <div>
      {/* Header row */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <p className="text-sm text-[#717e92]">
            {articles.length} article{articles.length !== 1 ? "s" : ""} tracked
          </p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Scanning..." : "Scan for News"}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <button
          onClick={() => setFilter("ALL")}
          className={cn(
            "border rounded-xl bg-white p-5 text-left transition-colors",
            filter === "ALL" ? "border-black" : "border-[#E4E7EC] hover:border-black/30"
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <Newspaper className="h-4 w-4 text-[#717e92]" />
            <span className="text-xs font-bold text-[#717e92] uppercase tracking-wide">All News</span>
          </div>
          <p className="text-2xl font-black text-black">{articles.length}</p>
        </button>
        <button
          onClick={() => setFilter("PORTFOLIO")}
          className={cn(
            "border rounded-xl bg-white p-5 text-left transition-colors",
            filter === "PORTFOLIO" ? "border-black" : "border-[#E4E7EC] hover:border-black/30"
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="h-4 w-4 text-[#717e92]" />
            <span className="text-xs font-bold text-[#717e92] uppercase tracking-wide">Portfolio</span>
          </div>
          <p className="text-2xl font-black text-black">{portfolioCount}</p>
        </button>
        <button
          onClick={() => setFilter("PODCAST")}
          className={cn(
            "border rounded-xl bg-white p-5 text-left transition-colors",
            filter === "PODCAST" ? "border-black" : "border-[#E4E7EC] hover:border-black/30"
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <Mic className="h-4 w-4 text-[#717e92]" />
            <span className="text-xs font-bold text-[#717e92] uppercase tracking-wide">Podcast</span>
          </div>
          <p className="text-2xl font-black text-black">{podcastCount}</p>
        </button>
        <button
          onClick={() => setFilter("ROUNDS")}
          className={cn(
            "border rounded-xl p-5 text-left transition-colors",
            filter === "ROUNDS" ? "border-emerald-600 bg-emerald-50" : "border-[#E4E7EC] bg-white hover:border-emerald-400"
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Round Announcements</span>
          </div>
          <p className="text-2xl font-black text-emerald-700">{roundAnnouncements.length}</p>
        </button>
        <button
          onClick={() => setFilter("SAVED")}
          className={cn(
            "border rounded-xl bg-white p-5 text-left transition-colors",
            filter === "SAVED" ? "border-black" : "border-[#E4E7EC] hover:border-black/30"
          )}
        >
          <div className="flex items-center gap-2 mb-2">
            <Bookmark className="h-4 w-4 text-[#717e92]" />
            <span className="text-xs font-bold text-[#717e92] uppercase tracking-wide">Saved</span>
          </div>
          <p className="text-2xl font-black text-black">{savedCount}</p>
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <input
          type="text"
          placeholder="Search articles by company, source, or keyword..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md rounded-xl bg-white border border-[#E4E7EC] pl-4 pr-4 py-2.5 text-sm text-black placeholder:text-[#717e92] focus:outline-none focus:ring-1 focus:ring-black/30"
        />
      </div>

      {/* Round Announcements — only shown when Rounds filter is active */}
      {!loading && filter === "ROUNDS" && roundAnnouncements.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Round Announcements</h3>
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-100 px-1.5 text-[11px] font-semibold text-emerald-700">
              {roundAnnouncements.length}
            </span>
          </div>

          <div className="border border-emerald-200 rounded-xl bg-emerald-50/50 overflow-hidden">
            {roundAnnouncements.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-4 px-5 py-4 border-b border-emerald-200 last:border-b-0 hover:bg-emerald-50 transition-colors group"
              >
                {/* Company logo */}
                <div className="h-10 w-10 rounded-lg bg-white border border-emerald-200 overflow-hidden flex items-center justify-center flex-shrink-0 mt-0.5">
                  {article.companyName ? (
                    <img
                      src={getLogoUrl(article.companyName.toLowerCase().replace(/\s+/g, "") + ".com")}
                      alt=""
                      className="h-5 w-5 object-contain"
                      onError={(e) => {
                        const t = e.target as HTMLImageElement
                        t.style.display = "none"
                        if (t.parentElement) {
                          t.parentElement.innerHTML = `<span class="text-xs font-bold text-emerald-700">${article.companyName?.[0] || "?"}</span>`
                        }
                      }}
                    />
                  ) : (
                    <TrendingUp className="h-4 w-4 text-emerald-600" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {article.companyName && (
                      <span className="text-xs font-bold text-emerald-800">{article.companyName}</span>
                    )}
                    {article.roundDetails && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 uppercase">
                        {article.roundDetails}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-black group-hover:text-black/80 line-clamp-2">
                    {article.title}
                  </p>
                  {article.snippet && (
                    <p className="text-xs text-[#717e92] mt-1 line-clamp-2">{article.snippet}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2">
                    {article.source && (
                      <span className="text-[11px] font-medium text-[#717e92]">{article.source}</span>
                    )}
                    {article.publishedAt && (
                      <span className="text-[11px] text-[#717e92]">
                        {formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Save + link */}
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    toggleSave(article.id, article.saved)
                  }}
                  className="flex-shrink-0 mt-1 p-1 rounded-md hover:bg-emerald-100 transition-colors"
                  title={article.saved ? "Remove from saved" : "Save article"}
                >
                  <Bookmark
                    className={cn(
                      "h-4 w-4 transition-colors",
                      article.saved ? "fill-emerald-700 text-emerald-700" : "text-emerald-400 opacity-0 group-hover:opacity-100"
                    )}
                  />
                </button>
                <ExternalLink className="h-4 w-4 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-1" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
          <RefreshCw className="h-6 w-6 text-[#717e92] animate-spin mb-3" />
          <p className="text-sm text-[#717e92]">Loading news...</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && articles.length === 0 && (
        <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-16">
          <Newspaper className="h-8 w-8 text-[#717e92] mb-3" />
          <p className="text-sm font-medium text-black mb-1">No news articles yet</p>
          <p className="text-xs text-[#717e92] mb-4">Click &quot;Scan for News&quot; to fetch the latest articles about your portfolio companies and podcast guests</p>
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Scanning..." : "Scan Now"}
          </button>
        </div>
      )}

      {/* Articles grouped by date */}
      {!loading && Object.entries(grouped).map(([date, dateArticles]) => (
        <div key={date} className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="h-3.5 w-3.5 text-[#717e92]" />
            <h3 className="text-xs font-bold text-[#717e92] uppercase tracking-wide">{date}</h3>
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F3F3F3] px-1.5 text-[11px] font-medium text-[#717e92]">
              {dateArticles.length}
            </span>
          </div>

          <div className="border border-[#E4E7EC] rounded-xl bg-white overflow-hidden">
            {dateArticles.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-4 px-5 py-4 border-b border-[#E4E7EC] last:border-b-0 hover:bg-[#F9FAFB] transition-colors group"
              >
                {/* Company logo */}
                <div className="h-10 w-10 rounded-lg bg-[#F3F3F3] overflow-hidden flex items-center justify-center flex-shrink-0 mt-0.5">
                  {article.companyName ? (
                    <img
                      src={getLogoUrl(article.companyName.toLowerCase().replace(/\s+/g, "") + ".com")}
                      alt=""
                      className="h-5 w-5 object-contain"
                      onError={(e) => {
                        const t = e.target as HTMLImageElement
                        t.style.display = "none"
                        if (t.parentElement) {
                          t.parentElement.innerHTML = `<span class="text-xs font-bold text-black">${article.companyName?.[0] || "?"}</span>`
                        }
                      }}
                    />
                  ) : (
                    <Newspaper className="h-4 w-4 text-[#717e92]" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-black group-hover:text-black/80 line-clamp-2">
                    {article.title}
                  </p>
                  {article.snippet && (
                    <p className="text-xs text-[#717e92] mt-1 line-clamp-2">{article.snippet}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2">
                    {article.source && (
                      <span className="text-[11px] font-medium text-[#717e92]">{article.source}</span>
                    )}
                    {article.companyName && (
                      <span className={cn(
                        "text-[10px] font-semibold px-2 py-0.5 rounded-full",
                        article.category === "PORTFOLIO" ? "bg-black/5 text-black" : "bg-blue-500/10 text-blue-700"
                      )}>
                        {article.companyName}
                      </span>
                    )}
                    {article.publishedAt && (
                      <span className="text-[11px] text-[#717e92]">
                        {formatDistanceToNow(new Date(article.publishedAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Save button */}
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    toggleSave(article.id, article.saved)
                  }}
                  className="flex-shrink-0 mt-1 p-1 rounded-md hover:bg-[#F3F3F3] transition-colors"
                  title={article.saved ? "Remove from saved" : "Save article"}
                >
                  <Bookmark
                    className={cn(
                      "h-4 w-4 transition-colors",
                      article.saved ? "fill-black text-black" : "text-[#717e92] opacity-0 group-hover:opacity-100"
                    )}
                  />
                </button>

                {/* External link icon */}
                <ExternalLink className="h-4 w-4 text-[#717e92] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-1" />
              </a>
            ))}
          </div>
        </div>
      ))}

      {!loading && filtered.length === 0 && articles.length > 0 && (
        <div className="border border-[#E4E7EC] rounded-xl bg-white flex flex-col items-center justify-center py-12">
          <p className="text-sm text-[#717e92]">No articles match your search</p>
        </div>
      )}
    </div>
  )
}
