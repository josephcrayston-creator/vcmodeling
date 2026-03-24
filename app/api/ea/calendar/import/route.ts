import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Parse ICS (iCalendar) format into events
function parseICS(icsContent: string) {
  const events: Array<{
    title: string
    date: Date
    time: string | null
    endTime: string | null
    location: string | null
    description: string | null
    externalId: string | null
  }> = []

  const eventBlocks = icsContent.split("BEGIN:VEVENT")

  for (let i = 1; i < eventBlocks.length; i++) {
    const block = eventBlocks[i].split("END:VEVENT")[0]

    const getField = (name: string): string | null => {
      const regex = new RegExp(`^${name}[^:]*:(.*)`, "m")
      const match = block.match(regex)
      if (!match) return null
      let value = match[1].trim()
      const lines = block.split("\n")
      const idx = lines.findIndex((l) => l.match(regex))
      if (idx >= 0) {
        let j = idx + 1
        while (j < lines.length && lines[j].startsWith(" ")) {
          value += lines[j].substring(1).trim()
          j++
        }
      }
      return value.replace(/\\n/g, "\n").replace(/\\,/g, ",").replace(/\\\\/g, "\\")
    }

    const summary = getField("SUMMARY")
    const dtstart = getField("DTSTART")
    const dtend = getField("DTEND")
    const location = getField("LOCATION")
    const description = getField("DESCRIPTION")
    const uid = getField("UID")

    if (!summary || !dtstart) continue

    const parseICSDate = (dateStr: string): Date | null => {
      const clean = dateStr.replace(/Z$/, "")
      if (clean.length === 8) {
        return new Date(`${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`)
      }
      if (clean.length >= 15) {
        const d = `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T${clean.slice(9, 11)}:${clean.slice(11, 13)}:${clean.slice(13, 15)}`
        return new Date(d)
      }
      return new Date(dateStr)
    }

    const formatTime = (dateStr: string): string | null => {
      if (dateStr.length <= 8) return null
      const date = parseICSDate(dateStr)
      if (!date || isNaN(date.getTime())) return null
      return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
    }

    const parsedDate = parseICSDate(dtstart)
    if (!parsedDate || isNaN(parsedDate.getTime())) continue

    events.push({
      title: summary,
      date: parsedDate,
      time: formatTime(dtstart),
      endTime: dtend ? formatTime(dtend) : null,
      location: location || null,
      description: description?.slice(0, 500) || null,
      externalId: uid || null,
    })
  }

  return events
}

function categorizeEvent(title: string): string {
  const t = title.toLowerCase()
  if (t.includes("meeting") || t.includes("call") || t.includes("sync") || t.includes("standup")) return "MEETING"
  if (t.includes("flight") || t.includes("travel") || t.includes("train") || t.includes("airport")) return "TRAVEL"
  if (t.includes("dinner") || t.includes("lunch") || t.includes("breakfast") || t.includes("drinks")) return "DINNER"
  return "EVENT"
}

// POST: Import events from ICS content or from a live subscription URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { icsContent, url, source, createdById } = body

    let content = icsContent

    // If a URL is provided, fetch the ICS content live
    if (url && !content) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(15000),
        })
        if (!res.ok) {
          return NextResponse.json({ error: `Failed to fetch calendar URL (${res.status})` }, { status: 400 })
        }
        content = await res.text()
        if (!content.includes("BEGIN:VCALENDAR")) {
          return NextResponse.json({ error: "URL does not contain valid calendar data" }, { status: 400 })
        }
      } catch {
        return NextResponse.json({ error: "Could not reach the calendar URL. Check that the URL is correct and publicly accessible." }, { status: 400 })
      }
    }

    if (!content) {
      return NextResponse.json({ error: "Either icsContent or url is required" }, { status: 400 })
    }

    const calendarSource = source || "SYNCED"
    const events = parseICS(content)
    let imported = 0

    // Only import future events
    const now = new Date()
    now.setHours(0, 0, 0, 0)

    for (const event of events) {
      if (event.date < now) continue

      // Skip duplicates by externalId + source
      if (event.externalId) {
        const existing = await prisma.eACalendarEvent.findFirst({
          where: { externalId: event.externalId, source: calendarSource },
        })
        if (existing) continue
      }

      await prisma.eACalendarEvent.create({
        data: {
          title: event.title,
          date: event.date,
          time: event.time,
          endTime: event.endTime,
          location: event.location,
          description: event.description,
          type: categorizeEvent(event.title),
          source: calendarSource,
          externalId: event.externalId,
          createdById: createdById || null,
        },
      })
      imported++
    }

    return NextResponse.json({ imported, total: events.length })
  } catch (error) {
    console.error("Error importing calendar:", error)
    return NextResponse.json({ error: "Failed to import calendar" }, { status: 500 })
  }
}
