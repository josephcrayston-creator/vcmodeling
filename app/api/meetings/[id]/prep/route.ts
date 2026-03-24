import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

interface RSSItem {
  title: string
  link: string
  source: string
  pubDate: string
  snippet: string
}

interface Attendee {
  name: string
  email: string
  company?: string
  linkedin?: string
}

function parseRSSItems(xml: string): RSSItem[] {
  const items: RSSItem[] = []
  const itemRegex = /<item>([\s\S]*?)<\/item>/g
  let match

  while ((match = itemRegex.exec(xml)) !== null) {
    const content = match[1]
    const title = content.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim() || ""
    const googleLink = content.match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim() || ""
    const pubDate = content.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim() || ""
    const source = content.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim() || ""
    const description = content.match(/<description>([\s\S]*?)<\/description>/)?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, "$1").trim() || ""
    const snippet = description.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").slice(0, 300)
    const realUrl = description.match(/<a\s+href="(https?:\/\/(?!news\.google\.com)[^"]+)"/)?.[1]
    const link = realUrl || googleLink

    if (title && link) {
      items.push({ title, link, source, pubDate, snippet })
    }
  }
  return items
}

async function searchNews(query: string, limit: number = 5): Promise<RSSItem[]> {
  try {
    const encoded = encodeURIComponent(query)
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`,
      {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!res.ok) return []
    const xml = await res.text()
    return parseRSSItems(xml).slice(0, limit)
  } catch {
    return []
  }
}

// Search for a person's LinkedIn profile URL via Brave Search
async function searchLinkedIn(name: string, company?: string): Promise<string | undefined> {
  try {
    const query = company
      ? `${name} ${company} linkedin`
      : `${name} linkedin`
    const encoded = encodeURIComponent(query)
    const res = await fetch(
      `https://search.brave.com/search?q=${encoded}&source=web`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html",
        },
        signal: AbortSignal.timeout(8000),
      }
    )
    if (!res.ok) return undefined
    const html = await res.text()

    // Extract LinkedIn profile URLs from the results
    const linkedinMatches = html.match(/linkedin\.com\/in\/[a-zA-Z0-9\-_%]+/g)
    if (linkedinMatches && linkedinMatches.length > 0) {
      return `https://www.${linkedinMatches[0]}`
    }
    return undefined
  } catch {
    return undefined
  }
}

// Split compound company names derived from domains: "Optumventures" → "Optum Ventures"
function splitCompanyName(name: string): string {
  // If already has spaces, return as-is
  if (name.includes(" ")) return name
  // Split on camelCase boundaries or common suffixes
  const split = name.replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/(ventures|capital|partners|labs|tech|group|health|digital|ai)$/i, " $1")
    .replace(/\s+/g, " ")
    .trim()
  // Capitalize each word
  return split.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ")
}

function formatArticle(article: RSSItem): string[] {
  const lines: string[] = []
  const date = article.pubDate ? new Date(article.pubDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""
  lines.push(`- [${article.title}](${article.link})`)
  if (article.source || date) lines.push(`  *${article.source}${date ? ` — ${date}` : ""}*`)
  const cleanSnippet = article.snippet
    .replace(/<[^>]*>/g, "")          // strip HTML tags
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, "")
    .replace(/&\w+;/g, "")
    .replace(/https?:\/\/\S+/g, "")  // strip leftover URLs
    .replace(/\s+/g, " ")
    .trim()
  if (cleanSnippet && cleanSnippet.length > 20) lines.push(`  ${cleanSnippet.slice(0, 150)}...`)
  return lines
}

interface MeetingData {
  title: string
  personName: string
  personTitle: string | null
  personCompany: string | null
  attendees: string | null
  date: Date
  time: string | null
  location: string | null
}

interface AttendeeResearch {
  attendee: Attendee
  articles: RSSItem[]
  companyArticles: RSSItem[]
}

interface PortfolioMatch {
  company: { name: string; stage: string; sector: string | null }
  investmentAmount: number | null
  roundName: string | null
  entryValuation: number | null
}

interface PipelineMatch {
  name: string
  stage: string
  sector: string | null
  valuation: number | null
  roundSize: number | null
  oneLiner: string | null
}

function buildPrepBrief(
  meeting: MeetingData,
  attendeeResearch: AttendeeResearch[],
  portfolioMatches: Map<string, PortfolioMatch>,
  pipelineMatches: Map<string, PipelineMatch>,
): string {
  const sections: string[] = []
  const attendees: Attendee[] = meeting.attendees ? JSON.parse(meeting.attendees) : []

  // Header
  sections.push(`# Meeting Prep: ${meeting.title}`)
  const dateStr = new Date(meeting.date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
  let metaLine = dateStr
  if (meeting.time) metaLine += ` at ${meeting.time}`
  if (meeting.location) metaLine += ` — ${meeting.location}`
  sections.push(metaLine)
  sections.push("")

  // Attendees section
  if (attendees.length > 0) {
    sections.push("## Attendees")
    for (const a of attendees) {
      let line = `- **${a.name}**`
      if (a.company) line += ` — ${a.company}`
      line += ` (${a.email})`
      sections.push(line)
    }
    sections.push("")
  } else {
    // Fallback: show the primary person
    sections.push("## About")
    let aboutLine = `**${meeting.personName}**`
    if (meeting.personTitle) aboutLine += ` — ${meeting.personTitle}`
    if (meeting.personCompany) aboutLine += ` at ${meeting.personCompany}`
    sections.push(aboutLine)
    sections.push("")
  }

  // Internal data — portfolio or pipeline matches
  const shownCompanies = new Set<string>()
  Array.from(portfolioMatches.entries()).forEach(([company, match]) => {
    if (shownCompanies.has(company)) return
    shownCompanies.add(company)
    sections.push("## 20VC Portfolio Connection")
    sections.push(`- **Company:** ${match.company.name} (${match.company.stage})`)
    if (match.company.sector) sections.push(`- **Sector:** ${match.company.sector}`)
    if (match.roundName) sections.push(`- **Round:** ${match.roundName}`)
    if (match.investmentAmount) sections.push(`- **Our Investment:** $${(match.investmentAmount / 1_000_000).toFixed(1)}M`)
    if (match.entryValuation) sections.push(`- **Entry Valuation:** $${(match.entryValuation / 1_000_000).toFixed(0)}M`)
    sections.push("")
  })

  Array.from(pipelineMatches.entries()).forEach(([company, match]) => {
    if (shownCompanies.has(company)) return
    shownCompanies.add(company)
    sections.push("## Pipeline Status")
    sections.push(`- **Company:** ${match.name} (Stage: ${match.stage})`)
    if (match.oneLiner) sections.push(`- **Description:** ${match.oneLiner}`)
    if (match.sector) sections.push(`- **Sector:** ${match.sector}`)
    if (match.valuation) sections.push(`- **Valuation:** $${(match.valuation / 1_000_000).toFixed(0)}M`)
    if (match.roundSize) sections.push(`- **Round Size:** $${(match.roundSize / 1_000_000).toFixed(1)}M`)
    sections.push("")
  })

  // Research per attendee
  if (attendeeResearch.length > 0) {
    for (const research of attendeeResearch) {
      const { attendee, articles, companyArticles } = research
      const label = attendee.name || attendee.email

      if (articles.length > 0) {
        sections.push(`## Recent News — ${label}`)
        for (const article of articles) {
          sections.push(...formatArticle(article))
        }
        sections.push("")
      }

      if (companyArticles.length > 0 && attendee.company) {
        sections.push(`## Recent News — ${attendee.company}`)
        for (const article of companyArticles) {
          sections.push(...formatArticle(article))
        }
        sections.push("")
      }
    }
  }

  // Check if we had zero articles total
  const totalArticles = attendeeResearch.reduce((sum, r) => sum + r.articles.length + r.companyArticles.length, 0)
  if (totalArticles === 0) {
    sections.push("## Recent News")
    sections.push("No recent news articles found. Consider checking LinkedIn or the company website for latest updates.")
    sections.push("")
  }

  return sections.join("\n")
}

// POST: Generate a prep brief for a meeting
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const meeting = await prisma.meeting.findUnique({ where: { id } })
    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 })
    }

    // Parse attendees from stored JSON
    const attendees: Attendee[] = meeting.attendees ? JSON.parse(meeting.attendees) : []

    // Build list of people to research
    // If we have attendees, research each one. Otherwise fall back to personName/personCompany
    const peopleToResearch: Attendee[] = attendees.length > 0
      ? attendees
      : [{
          name: meeting.personName,
          email: "",
          company: meeting.personCompany || undefined,
        }]

    // Search news + LinkedIn for each person and their company in parallel
    // Uses progressive fallback: specific query first, broader if no results
    const researchPromises = peopleToResearch.map(async (person): Promise<AttendeeResearch> => {
      const hasFullName = person.name && person.name.split(" ").length >= 2
      const companyContext = person.company || ""
      // Try to make the company name more searchable (e.g., "Optumventures" → "Optum Ventures")
      const searchableCompany = companyContext ? splitCompanyName(companyContext) : ""

      // --- Person search with progressive fallback ---
      let articles: RSSItem[] = []
      if (hasFullName && searchableCompany) {
        // Try: "Tom Capon" "Optum Ventures"
        articles = await searchNews(`"${person.name}" "${searchableCompany}"`, 4)
        if (articles.length === 0) {
          // Fallback: "Tom Capon" Optum Ventures
          articles = await searchNews(`"${person.name}" ${searchableCompany}`, 4)
        }
        if (articles.length === 0) {
          // Fallback: just the full name
          articles = await searchNews(`"${person.name}"`, 4)
        }
      } else if (hasFullName) {
        articles = await searchNews(`"${person.name}"`, 4)
      } else if (person.name && searchableCompany) {
        articles = await searchNews(`${person.name} ${searchableCompany}`, 4)
      }

      // --- Company search with progressive fallback ---
      let companyArticles: RSSItem[] = []
      if (searchableCompany) {
        companyArticles = await searchNews(`"${searchableCompany}" startup OR funding OR investment`, 4)
        if (companyArticles.length === 0) {
          // Fallback: without quotes
          companyArticles = await searchNews(`${searchableCompany} startup OR funding OR investment`, 4)
        }
        if (companyArticles.length === 0) {
          // Fallback: just company name
          companyArticles = await searchNews(searchableCompany, 4)
        }
      }

      // --- LinkedIn search ---
      let linkedin = person.linkedin
      if (person.name && !linkedin) {
        linkedin = await searchLinkedIn(person.name, person.company) || undefined
      }

      if (linkedin) {
        person.linkedin = linkedin
      }

      return { attendee: person, articles, companyArticles }
    })

    const attendeeResearch = await Promise.all(researchPromises)

    // Update attendees JSON with LinkedIn URLs
    const enrichedAttendees = peopleToResearch.map((p) => ({
      name: p.name,
      email: p.email,
      company: p.company,
      linkedin: p.linkedin,
    }))
    if (attendees.length > 0) {
      await prisma.meeting.update({
        where: { id },
        data: { attendees: JSON.stringify(enrichedAttendees) },
      })
    }

    // Check portfolio/pipeline for all companies mentioned
    const portfolioMatches = new Map<string, PortfolioMatch>()
    const pipelineMatches = new Map<string, PipelineMatch>()

    const companies = new Set<string>()
    for (const person of peopleToResearch) {
      if (person.company) companies.add(person.company)
    }
    if (meeting.personCompany) companies.add(meeting.personCompany)

    for (const companyName of Array.from(companies)) {
      const lower = companyName.toLowerCase()

      const portfolioMatch = await prisma.portfolio.findFirst({
        where: { company: { name: { contains: lower } } },
        include: { company: { select: { name: true, stage: true, sector: true } } },
      })

      if (portfolioMatch) {
        portfolioMatches.set(companyName, portfolioMatch)
      } else {
        const pipelineMatch = await prisma.company.findFirst({
          where: { name: { contains: lower } },
          select: { name: true, stage: true, sector: true, valuation: true, roundSize: true, oneLiner: true },
        })
        if (pipelineMatch) {
          pipelineMatches.set(companyName, pipelineMatch)
        }
      }
    }

    // Build the prep brief
    const prepBrief = buildPrepBrief(
      meeting,
      attendeeResearch,
      portfolioMatches,
      pipelineMatches,
    )

    // Save to database
    const updated = await prisma.meeting.update({
      where: { id },
      data: {
        prepBrief,
        prepGeneratedAt: new Date(),
      },
      include: { createdBy: true },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Error generating prep brief:", error)
    return NextResponse.json({ error: "Failed to generate prep brief" }, { status: 500 })
  }
}
