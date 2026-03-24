import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

interface RSSItem {
  title: string
  link: string
  source: string
  pubDate: string
  snippet: string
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
    const snippet = description.replace(/<[^>]*>/g, "").slice(0, 300)

    // Extract the real article URL from the description HTML <a href="..."> tags
    // Google News RSS wraps real URLs in the description; the <link> is a Google redirect
    const realUrl = description.match(/<a\s+href="(https?:\/\/[^"]+)"/)?.[1]
    const link = realUrl || googleLink

    if (title && link) {
      items.push({ title, link, source, pubDate, snippet })
    }
  }
  return items
}

// Credible tech/business sources — articles from these are more trustworthy
const CREDIBLE_SOURCES = [
  "techcrunch", "bloomberg", "reuters", "the verge", "wired", "the information",
  "financial times", "wall street journal", "wsj", "forbes", "business insider",
  "cnbc", "venturebeat", "sifted", "eu-startups", "tech.eu", "finsmes",
  "crunchbase", "pitchbook", "dealroom", "the saas news", "mashable",
  "ars technica", "engadget", "zdnet", "cnet", "protocol", "axios",
  "fortune", "fast company", "inc.", "entrepreneur", "decrypt", "coindesk",
  "pr newswire", "businesswire", "globenewswire", "prnewswire",
  "startup hub", "startuphub", "bitget", "fintech futures", "yahoo finance",
  "adweek", "the tech buzz",
]

function isCredibleSource(source: string): boolean {
  if (!source) return false
  const s = source.toLowerCase()
  for (const credible of CREDIBLE_SOURCES) {
    if (s.includes(credible)) return true
  }
  return false
}

// Check if an article is actually relevant to the company
function isRelevant(companyName: string, domain: string | null, title: string, _snippet: string, source: string): boolean {
  // First: only accept articles from credible tech/business sources
  if (!isCredibleSource(source)) return false

  const titleLower = title.toLowerCase()
  const name = companyName.toLowerCase()
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

  // Domain mention in the title is always a strong signal (e.g. "perplexity.ai")
  if (domain && titleLower.includes(domain.toLowerCase())) return true

  // The company name MUST appear in the title — snippet-only matches are too noisy
  // For multi-word names, check the full name in the title
  if (name.includes(" ")) {
    if (!titleLower.includes(name)) return false
    return true
  }

  // For single-word names: require the name as a whole word in the title
  const nameInTitle = new RegExp(`\\b${escapedName}\\b`, "i").test(title)
  if (!nameInTitle) return false

  // For very short or common words, require additional startup/funding context in the title
  const commonWords = new Set([
    "slay", "zero", "remote", "vital", "popup", "merge", "linear", "digits",
    "lio", "archy", "pogo", "ellis", "bonnet", "alloy", "allo", "rayon",
    "driveway", "clubhouse", "hopin", "captions", "eql", "hofy", "kevin",
    "denki", "numeral", "papaya", "pletta",
  ])

  if (commonWords.has(name) || name.length <= 4) {
    const techContextInTitle = [
      "startup", "funding", "raised", "raises", "series", "seed", "investor",
      "venture", "round", "million", "billion", "ceo", "founder", "valuation",
      "acquisition", "acquired", "ipo", "unicorn", "fintech", "saas",
      "platform", "app", "tech", "capital", "launch", "revenue", "arr",
    ]
    const hasTechContext = techContextInTitle.some((w) => titleLower.includes(w))
    if (!hasTechContext) return false
  }

  return true
}

// Detect if an article is announcing a funding round
function detectRoundAnnouncement(title: string, snippet: string): { isRound: boolean; details: string | null } {
  const text = `${title} ${snippet}`.toLowerCase()

  // Patterns that indicate a funding round announcement
  const roundPatterns = [
    /raises?\s+\$[\d,.]+\s*(m|mm|million|b|billion|k|thousand)/i,
    /raised\s+\$[\d,.]+\s*(m|mm|million|b|billion|k|thousand)/i,
    /raising\s+\$[\d,.]+/i,
    /\$[\d,.]+\s*(m|mm|million|b|billion)\s*(seed|series\s*[a-f]|round|funding|raise)/i,
    /series\s*[a-f]\s*(round|funding)?\s*(of\s+)?\$[\d,.]+/i,
    /seed\s*(round|funding)\s*(of\s+)?\$[\d,.]+/i,
    /pre-seed\s*(round|funding)?\s*(of\s+)?\$[\d,.]+/i,
    /funding\s+round\s*(of\s+)?\$[\d,.]+/i,
    /closes?\s+\$[\d,.]+\s*(m|mm|million|b|billion)/i,
    /secures?\s+\$[\d,.]+\s*(m|mm|million|b|billion)/i,
    /lands?\s+\$[\d,.]+\s*(m|mm|million|b|billion)/i,
    /bags?\s+\$[\d,.]+\s*(m|mm|million|b|billion)/i,
    /nabs?\s+\$[\d,.]+\s*(m|mm|million|b|billion)/i,
    /gets?\s+\$[\d,.]+\s*(m|mm|million|b|billion)\s*(in\s+)?funding/i,
  ]

  const fullText = `${title} ${snippet}`

  for (const pattern of roundPatterns) {
    const match = fullText.match(pattern)
    if (match) {
      // Extract the round details from the title (more concise)
      const titleMatch = title.match(/\$[\d,.]+\s*(m|mm|million|b|billion|k|thousand)/i)
      const roundType = title.match(/series\s*[a-f]|seed|pre-seed|funding round/i)
      let details = ""
      if (roundType) details += roundType[0]
      if (titleMatch) details += (details ? " — " : "") + titleMatch[0]
      return { isRound: true, details: details || match[0] }
    }
  }

  // Also check for keyword combinations without dollar amounts
  const hasRoundKeyword = /\b(series\s*[a-f]|seed round|funding round|pre-seed)\b/i.test(text)
  const hasFundingVerb = /\b(raises?|raised|raising|closes?|closed|secures?|secured|announces?)\b/i.test(text)
  const hasFundingNoun = /\b(funding|round|investment|capital)\b/i.test(text)

  if (hasRoundKeyword && (hasFundingVerb || hasFundingNoun)) {
    const roundType = fullText.match(/series\s*[a-f]|seed round|pre-seed|funding round/i)
    return { isRound: true, details: roundType ? roundType[0] : "New funding" }
  }

  return { isRound: false, details: null }
}

type ArticleData = {
  title: string
  url: string
  source: string
  publishedAt: Date | null
  snippet: string
  companyName: string
  category: string
  roundAnnouncement: boolean
  roundDetails: string | null
}

// Dedicated search for podcast brand mentions (20VC, Business of Sport)
async function fetchNewsForPodcastBrand(
  brandName: string,
  searchTerms: string[],
  category: string
): Promise<ArticleData[]> {
  try {
    // Use multiple search terms joined with OR for broader coverage
    const query = searchTerms.map((t) => `"${t}"`).join(" OR ")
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
    const items = parseRSSItems(xml)

    // Looser relevance check: any search term appearing in title or snippet
    const lowerTerms = searchTerms.map((t) => t.toLowerCase())
    return items
      .filter((item) => {
        const text = `${item.title} ${item.snippet}`.toLowerCase()
        return lowerTerms.some((term) => text.includes(term))
      })
      .slice(0, 5)
      .map((item) => {
        // Podcast brand articles should never be tagged as round announcements
        return {
          title: item.title,
          url: item.link,
          source: item.source || "Unknown",
          publishedAt: item.pubDate ? new Date(item.pubDate) : null,
          snippet: item.snippet,
          companyName: brandName,
          category,
          roundAnnouncement: false,
          roundDetails: null,
        }
      })
  } catch {
    return []
  }
}

async function fetchNewsForCompany(
  companyName: string,
  domain: string | null,
  sector: string | null,
  category: string
): Promise<ArticleData[]> {
  try {
    // Build a more specific search query
    let query = `"${companyName}"`
    if (domain) {
      query += ` OR "${domain}"`
    }
    // Add sector context for disambiguation
    if (sector) {
      query += ` ${sector.split("/")[0].trim()}`
    }
    query += " startup OR funding OR tech"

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
    const items = parseRSSItems(xml)

    // Filter for relevance
    return items
      .filter((item) => isRelevant(companyName, domain, item.title, item.snippet, item.source))
      .slice(0, 3)
      .map((item) => {
        const round = detectRoundAnnouncement(item.title, item.snippet)
        // Only flag as round announcement if the company name actually appears in the title
        // This prevents false positives where a different company's round is matched
        const nameInTitle = companyName.toLowerCase().split(" ").length > 1
          ? item.title.toLowerCase().includes(companyName.toLowerCase())
          : new RegExp(`\\b${companyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(item.title)
        const domainInTitle = domain ? item.title.toLowerCase().includes(domain.toLowerCase()) : false
        const isValidRound = round.isRound && (nameInTitle || domainInTitle)
        return {
          title: item.title,
          url: item.link,
          source: item.source || "Unknown",
          publishedAt: item.pubDate ? new Date(item.pubDate) : null,
          snippet: item.snippet,
          companyName,
          category,
          roundAnnouncement: isValidRound,
          roundDetails: isValidRound ? round.details : null,
        }
      })
  } catch {
    return []
  }
}

// GET: Return stored news articles
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category")
    const saved = searchParams.get("saved")
    const limit = parseInt(searchParams.get("limit") || "100")

    const where: Record<string, unknown> = {}
    if (category) where.category = category
    if (saved === "true") where.saved = true

    const articles = await prisma.newsArticle.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      take: limit,
    })

    return NextResponse.json(articles)
  } catch (error) {
    console.error("Error fetching news:", error)
    return NextResponse.json([], { status: 500 })
  }
}

// PATCH: Toggle saved status on an article
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, saved } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    const updated = await prisma.newsArticle.update({
      where: { id },
      data: { saved: saved ?? true },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Error updating article:", error)
    return NextResponse.json({ error: "Failed to update" }, { status: 500 })
  }
}

// POST: Scrape fresh news for portfolio companies and podcast guests
export async function POST() {
  try {
    // Get portfolio companies with domain and sector for better queries
    const portfolioCompanies = await prisma.portfolio.findMany({
      include: { company: { select: { name: true, domain: true, sector: true } } },
    })

    const allArticles: ArticleData[] = []

    // Build portfolio queries with domain context
    const portfolioQueries = portfolioCompanies.map((p) => ({
      name: p.company.name,
      domain: p.company.domain,
      sector: p.company.sector,
      category: "PORTFOLIO",
    }))

    // Process portfolio queries in batches of 5
    for (let i = 0; i < portfolioQueries.length; i += 5) {
      const batch = portfolioQueries.slice(i, i + 5)
      const results = await Promise.all(
        batch.map((q) => fetchNewsForCompany(q.name, q.domain, q.sector, q.category))
      )
      allArticles.push(...results.flat())
    }

    // Dedicated podcast brand searches with broader terms
    const podcastBrandResults = await Promise.all([
      fetchNewsForPodcastBrand("20VC", [
        "20VC", "20 Minutes VC", "Twenty Minute VC", "Harry Stebbings podcast", "Harry Stebbings 20VC",
      ], "PODCAST"),
      fetchNewsForPodcastBrand("Business of Sport", [
        "Business of Sport podcast", "Business of Sport Harry Stebbings",
      ], "PODCAST"),
    ])
    allArticles.push(...podcastBrandResults.flat())

    // Deduplicate by URL and upsert into database
    const seen = new Set<string>()
    let added = 0
    for (const article of allArticles) {
      if (seen.has(article.url)) continue
      seen.add(article.url)

      try {
        await prisma.newsArticle.upsert({
          where: { url: article.url },
          create: {
            title: article.title,
            url: article.url,
            source: article.source,
            publishedAt: article.publishedAt,
            snippet: article.snippet,
            companyName: article.companyName,
            category: article.category,
            roundAnnouncement: article.roundAnnouncement,
            roundDetails: article.roundDetails,
          },
          update: {},
        })
        added++
      } catch {
        // skip duplicates or errors
      }
    }

    // Return all articles
    const articles = await prisma.newsArticle.findMany({
      orderBy: { publishedAt: "desc" },
      take: 100,
    })

    return NextResponse.json({ added, total: articles.length, articles })
  } catch (error) {
    console.error("Error scraping news:", error)
    return NextResponse.json({ error: "Failed to scrape news" }, { status: 500 })
  }
}
