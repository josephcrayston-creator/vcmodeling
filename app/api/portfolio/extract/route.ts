import { NextRequest, NextResponse } from "next/server"

const MONEY = /\$[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|[mMbBkK](?:illion|n)?))?/

function parseMoney(s: string): number | null {
  if (!s) return null
  let clean = s.replace(/[$£€\s]/g, "").replace(/,/g, "")
  let multiplier = 1
  if (/[bB](?:illion|n)?$/.test(clean)) { multiplier = 1_000_000_000; clean = clean.replace(/[bB](?:illion|n)?$/, "") }
  else if (/[mM](?:illion|m|n)?$/.test(clean)) { multiplier = 1_000_000; clean = clean.replace(/[mM](?:illion|m|n)?$/, "") }
  else if (/[kK]$/.test(clean)) { multiplier = 1_000; clean = clean.replace(/[kK]$/, "") }
  const num = parseFloat(clean)
  return isNaN(num) ? null : num * multiplier
}

function findMoney(text: string, ...labels: string[]): number | null {
  for (const label of labels) {
    const re = new RegExp(label + "\\s*[:;]?\\s*(" + MONEY.source + ")", "i")
    const m = text.match(re)
    if (m) return parseMoney(m[1])
  }
  return null
}


function extractDealInfo(text: string) {
  const t = text.replace(/\r\n/g, "\n")
  const flat = t.replace(/\s+/g, " ")

  const result: Record<string, string | number | null> = {
    companyName: null,
    investmentAmount: null,
    entryValuation: null,
    roundSize: null,
    roundName: null,
    ownershipPct: null,
    shareType: null,
    investedAt: null,
    notes: null,
  }

  // --- Company name ---
  // "Company Perplexity AI, Inc." or "Company: Perplexity AI, Inc."
  const companyMatch = flat.match(/(?:^|\s)Company\s*[:;]?\s+([A-Z][A-Za-z0-9\s&.]+?)(?:,?\s*Inc\.?|,?\s*LLC|,?\s*Ltd\.?|,?\s*Corp\.?|\s{2,}|\n)/i)
  if (companyMatch) {
    result.companyName = companyMatch[1].trim().replace(/[.,]+$/, "")
  }
  // Fallback: title pattern "TERM SHEET — COMPANY NAME"
  if (!result.companyName) {
    const titleMatch = flat.match(/TERM\s+SHEET\s*[—–-]+\s*(.+?)(?:,?\s*INC\.?|,?\s*LLC|STRICTLY|$)/i)
    if (titleMatch) result.companyName = titleMatch[1].trim().replace(/[.,]+$/, "")
  }
  // Fallback: "Financing · Company Name"
  if (!result.companyName) {
    const finMatch = flat.match(/Financing\s*[·•]\s*([A-Z][A-Za-z0-9\s&.]+?)(?:,?\s*Inc\.?|,?\s*LLC|$)/i)
    if (finMatch) result.companyName = finMatch[1].trim().replace(/[.,]+$/, "")
  }

  // --- Investment amount (what 20VC/lead investor is putting in) ---
  result.investmentAmount = findMoney(flat,
    "20VC\\s+Commitment",
    "(?:Our|Lead|Investor)\\s+Commitment",
    "Investment\\s+(?:Amount|Size)",
    "(?:Investment|Subscription|Purchase)\\s+(?:Amount|Price)",
    "Commitment",
    "(?:Investor|Purchaser)\\s+(?:shall|agrees?\\s+to|will)\\s+(?:invest|purchase|subscribe)[^$]*?"
  )

  // --- Post-money valuation ---
  result.entryValuation = findMoney(flat,
    "Post[- ]?Money\\s+Valuation",
    "Post[- ]?Money",
    "Valuation\\s*\\(post",
    "Post[- ]?money\\s+val"
  )

  // Pre-money → compute post-money if needed
  if (!result.entryValuation) {
    const preMoney = findMoney(flat, "Pre[- ]?Money\\s+Valuation", "Pre[- ]?Money")
    if (preMoney && result.investmentAmount) {
      result.entryValuation = preMoney + (result.investmentAmount as number)
    } else if (preMoney) {
      // Check for aggregate raise to compute post-money
      const raise = findMoney(flat, "Aggregate\\s+Raise", "Total\\s+(?:Raise|Round)")
      if (raise) result.entryValuation = preMoney + raise
    }
  }

  // --- Round size ---
  result.roundSize = findMoney(flat,
    "Aggregate\\s+Raise",
    "Total\\s+(?:Raise|Round|Offering)",
    "Round\\s+Size",
    "Offering\\s+(?:Amount|Size)"
  )

  // --- Round name ---
  const roundMatch = flat.match(/(?:Security\s+Type|Round)\s*[:;]?\s*((?:Pre-?)?Seed|Series\s+[A-H]\d?|Angel|Bridge|Convertible\s+Note|SAFE)(?:\s+Preferred)?/i)
  if (roundMatch) {
    result.roundName = roundMatch[1].trim()
  } else {
    const generalRound = flat.match(/\b((?:Pre-?)?Seed|Series\s+[A-H]\d?)\s+(?:Preferred\s+Stock\s+)?(?:Financing|Round|Investment)/i)
    if (generalRound) result.roundName = generalRound[1].trim()
  }

  // --- Share type ---
  const shareMatch = flat.match(/\b((?:Series\s+[A-H]\d?\s+)?(?:Seed\s+)?Preferred\s+Stock|Common\s+Stock|SAFE|Convertible\s+Note|Ordinary\s+Shares)\b/i)
  if (shareMatch) result.shareType = shareMatch[1].trim()

  // --- Ownership percentage ---
  const ownPatterns = [
    /(?:ownership|equity|stake|interest)\s*[:;]?\s*([\d.]+)\s*%/i,
    /([\d.]+)\s*%\s*(?:ownership|equity|stake|of\s+the\s+company|of\s+(?:outstanding|fully[- ]?diluted))/i,
    /(?:representing|equal\s+to)\s+([\d.]+)\s*%/i,
  ]
  for (const pat of ownPatterns) {
    const m = flat.match(pat)
    if (m) { result.ownershipPct = parseFloat(m[1]); break }
  }
  // Compute from amount / post-money
  if (!result.ownershipPct && result.investmentAmount && result.entryValuation) {
    result.ownershipPct = Math.round(((result.investmentAmount as number) / (result.entryValuation as number)) * 10000) / 100
  }

  // --- Date ---
  const MONTHS = "(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)"
  // "March 22, 2026" standalone near the top
  const writtenDateMatch = t.match(new RegExp(`(${MONTHS}\\s+\\d{1,2},?\\s+\\d{4})`, "i"))
  if (writtenDateMatch) {
    const d = new Date(writtenDateMatch[1])
    if (!isNaN(d.getTime())) result.investedAt = d.toISOString().split("T")[0]
  }
  // ISO format
  if (!result.investedAt) {
    const isoMatch = flat.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2})/)
    if (isoMatch) result.investedAt = isoMatch[1].replace(/\//g, "-")
  }

  // --- Notes: key deal terms ---
  const noteTerms: string[] = []
  if (/board\s+(?:seat|observer|composition|representation)/i.test(flat)) noteTerms.push("Board seat")
  if (/pro[- ]?rata\s+rights/i.test(flat)) noteTerms.push("Pro-rata rights")
  if (/liquidation\s+preference/i.test(flat)) {
    const lp = flat.match(/(\d+(?:\.\d+)?)\s*x\s*(?:non[- ]?participating|liquidation)/i)
    noteTerms.push(lp ? `${lp[1]}x liquidation preference` : "Liquidation preference")
  }
  if (/anti[- ]?dilution/i.test(flat)) noteTerms.push("Anti-dilution protection")
  if (/drag[- ]?along/i.test(flat)) noteTerms.push("Drag-along")
  if (/(?:tag[- ]?along|co[- ]?sale\s+rights)/i.test(flat)) noteTerms.push("Tag-along/co-sale")
  if (/information\s+rights/i.test(flat)) noteTerms.push("Information rights")
  if (/most\s+favou?red\s+nation|MFN/i.test(flat)) noteTerms.push("MFN")
  if (/vesting/i.test(flat)) noteTerms.push("Vesting provisions")
  if (/protective\s+provisions/i.test(flat)) noteTerms.push("Protective provisions")
  if (/(?:right\s+of\s+first\s+refusal|ROFR)/i.test(flat)) noteTerms.push("ROFR")
  if (noteTerms.length > 0) result.notes = noteTerms.join(", ")

  // --- Fallback: biggest dollar amounts ---
  const moneyGlobal = /\$[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|[mMbBkK](?:illion|n)?))?/g
  if (!result.investmentAmount || !result.entryValuation) {
    const allAmounts = [...flat.matchAll(moneyGlobal)]
      .map(m => parseMoney(m[0])!)
      .filter(a => a > 0)
      .sort((a, b) => b - a)
    // Deduplicate
    const unique = [...new Set(allAmounts)]
    if (!result.entryValuation && unique.length > 0) result.entryValuation = unique[0]
    if (!result.investmentAmount && unique.length > 1) result.investmentAmount = unique[1]
    if (!result.roundSize && unique.length > 2) {
      const candidate = unique.find(v => v !== result.entryValuation && v !== result.investmentAmount)
      if (candidate) result.roundSize = candidate
    }
  }

  return result
}

// POST: Upload a document and extract investment details
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    let documentText = ""
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const fileName = file.name.toLowerCase()

    if (fileName.endsWith(".pdf")) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const pdfParse = require("pdf-parse")
        const pdfData = await pdfParse(buffer)
        documentText = pdfData.text
      } catch (e) {
        console.error("PDF parse error:", e)
        return NextResponse.json({ error: "Failed to parse PDF." }, { status: 400 })
      }
    } else if (fileName.endsWith(".docx")) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mammoth = require("mammoth")
        const result = await mammoth.extractRawText({ buffer })
        documentText = result.value
      } catch {
        return NextResponse.json({ error: "Failed to parse Word document." }, { status: 400 })
      }
    } else {
      documentText = buffer.toString("utf-8")
    }

    if (!documentText.trim() || documentText.trim().length < 10) {
      return NextResponse.json({ error: "Could not extract enough text from the document." }, { status: 400 })
    }

    const extracted = extractDealInfo(documentText)

    return NextResponse.json(extracted)
  } catch (error) {
    console.error("Error extracting from document:", error)
    return NextResponse.json({ error: "Failed to analyze document" }, { status: 500 })
  }
}
