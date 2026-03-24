import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

interface Attendee {
  name: string
  email: string
  company?: string
}

interface CalendarEvent {
  title: string
  date: string
  time?: string
  location?: string
  personName?: string
  personTitle?: string
  personCompany?: string
  attendees: Attendee[]
}

// Unfold ICS line continuations (lines starting with space/tab are continuations)
function unfoldICS(icsText: string): string {
  return icsText.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "")
}

// Get a property value from an ICS event block
function getICSProp(block: string, prop: string): string {
  const regex = new RegExp(`^${prop}[^:]*:(.*)$`, "m")
  return block.match(regex)?.[1]?.trim() || ""
}

// Extract attendees from ICS ATTENDEE lines
// Format: ATTENDEE;CN=John Smith;ROLE=REQ-PARTICIPANT:mailto:john@example.com
function parseAttendees(block: string, calendarOwnerEmail: string): Attendee[] {
  const allAttendees: Attendee[] = []
  const lines = block.split("\n")

  for (const line of lines) {
    if (!line.startsWith("ATTENDEE")) continue

    const emailMatch = line.match(/mailto:([^\s;]+)/i)
    if (!emailMatch) continue
    const email = emailMatch[1].toLowerCase().trim()

    const cnMatch = line.match(/CN=([^;:]+)/i)
    let name = cnMatch ? cnMatch[1].trim().replace(/^"(.*)"$/, "$1") : ""

    // If CN is just the email, derive a proper name
    if (!name || name === email || name.includes("@")) {
      name = deriveNameFromEmail(email)
    }

    const company = deriveCompanyFromEmail(email)
    allAttendees.push({ name, email, company })
  }

  // Filter out only the calendar owner (you) — keep everyone else including the organizer
  const ownerLower = calendarOwnerEmail.toLowerCase()
  return allAttendees.filter((a) => a.email !== ownerLower)
}


// Convert email to a readable name: joe.smith@company.com → "Joe Smith"
function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0]
  // Handle common separators: dots, underscores, hyphens
  return local
    .split(/[._\-+]/)
    .filter((part) => part.length > 0 && !/^\d+$/.test(part))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ")
}

// Derive company name from email domain: joe@airbnb.com → "Airbnb"
function deriveCompanyFromEmail(email: string): string | undefined {
  const domain = email.split("@")[1]
  if (!domain) return undefined

  // Skip generic email providers
  const genericDomains = new Set([
    "gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com",
    "live.com", "icloud.com", "me.com", "mac.com", "aol.com", "protonmail.com",
    "proton.me", "hey.com", "fastmail.com", "zoho.com", "mail.com",
  ])
  if (genericDomains.has(domain.toLowerCase())) return undefined

  // Take the domain name (without TLD) and capitalize it
  const parts = domain.split(".")
  const companyPart = parts.length >= 2 ? parts[parts.length - 2] : parts[0]
  return companyPart.charAt(0).toUpperCase() + companyPart.slice(1)
}

// Convert a UTC Date to a specific timezone and return date/time strings
function convertToTimezone(utcDate: Date, timezone: string): { date: string; time: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
  })
  const timeFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit", minute: "2-digit", hour12: false,
  })
  return {
    date: formatter.format(utcDate),       // YYYY-MM-DD
    time: timeFormatter.format(utcDate),   // HH:MM
  }
}

// Parse an ICS datetime, converting to the calendar's declared timezone
function parseICSDateTime(block: string, calendarTimezone: string): { date: string; time?: string } | null {
  const dtstartLine = block.match(/^DTSTART[^:]*:(.*)$/m)
  if (!dtstartLine) return null

  const raw = dtstartLine[1].trim()
  const tzidMatch = block.match(/DTSTART;TZID=([^:]+):/)

  // Handle VALUE=DATE (all-day events)
  if (block.match(/DTSTART;VALUE=DATE:/)) {
    const dateMatch = raw.match(/^(\d{4})(\d{2})(\d{2})$/)
    if (dateMatch) {
      return { date: `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` }
    }
  }

  const dtMatch = raw.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?Z?$/)
  if (!dtMatch) return null

  const [, year, month, day, hour, minute] = dtMatch

  if (!hour) {
    return { date: `${year}-${month}-${day}` }
  }

  const isUTC = raw.endsWith("Z")

  if (isUTC) {
    // Convert UTC to the calendar's declared timezone
    const utcDate = new Date(Date.UTC(
      parseInt(year), parseInt(month) - 1, parseInt(day),
      parseInt(hour), parseInt(minute), 0
    ))
    return convertToTimezone(utcDate, calendarTimezone)
  }

  if (tzidMatch) {
    // Time is in a specific timezone — convert to calendar timezone via UTC
    const sourceTz = tzidMatch[1]
    // Build UTC from the source timezone
    const utcGuess = Date.UTC(
      parseInt(year), parseInt(month) - 1, parseInt(day),
      parseInt(hour), parseInt(minute), 0
    )
    // Find offset: what does our UTC guess look like in the source timezone?
    const inSource = new Date(utcGuess).toLocaleString("en-US", { timeZone: sourceTz, hour12: false })
    const parts = inSource.match(/(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+)/)
    if (parts) {
      const diffMs = ((parseInt(hour) - parseInt(parts[4])) * 60 + (parseInt(minute) - parseInt(parts[5]))) * 60 * 1000
      const actualUTC = new Date(utcGuess - diffMs)
      return convertToTimezone(actualUTC, calendarTimezone)
    }
    // Fallback
    return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` }
  }

  // No timezone info — treat as already in calendar timezone
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` }
}

function parseICS(icsText: string): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const unfolded = unfoldICS(icsText)

  // Extract the calendar-level timezone (X-WR-TIMEZONE) — this is the user's timezone
  const calTzMatch = unfolded.match(/X-WR-TIMEZONE:(.+)/m)
  const calendarTimezone = calTzMatch ? calTzMatch[1].trim() : Intl.DateTimeFormat().resolvedOptions().timeZone

  // Extract the calendar owner email (X-WR-CALNAME is usually the owner's email in Google Calendar)
  const calNameMatch = unfolded.match(/X-WR-CALNAME:(.+)/m)
  const calendarOwnerEmail = calNameMatch ? calNameMatch[1].trim() : ""

  const eventBlocks = unfolded.split("BEGIN:VEVENT")

  for (let i = 1; i < eventBlocks.length; i++) {
    const block = eventBlocks[i].split("END:VEVENT")[0]

    const summary = getICSProp(block, "SUMMARY")
    const location = getICSProp(block, "LOCATION") || undefined
    const description = getICSProp(block, "DESCRIPTION")

    const dt = parseICSDateTime(block, calendarTimezone)
    if (!summary || !dt) continue

    // Parse attendees — filter out yourself (the calendar owner), keep everyone else including organizer
    let attendees = parseAttendees(block, calendarOwnerEmail)

    // Try to enrich attendee names from the DESCRIPTION field
    // Cal.com and other tools put full names in the description like:
    // "Who:\nJoseph Crayston - Organizer\njosephcrayston@gmail.com\nDevansh Taliyan\ndevanshtaliyan04@gmail.com"
    if (description && attendees.length > 0) {
      const descLines = description.replace(/\\n/g, "\n").split("\n").map((l: string) => l.trim())
      attendees = attendees.map((a) => {
        // Find the email in desc, and check the line before it for a proper name
        const emailIdx = descLines.findIndex((l: string) => l.toLowerCase() === a.email.toLowerCase())
        if (emailIdx > 0) {
          const nameLine = descLines[emailIdx - 1]
          // Make sure it looks like a name (not a URL, not a label like "Who:")
          if (nameLine && !nameLine.includes("://") && !nameLine.includes(":") && !nameLine.includes("@") && nameLine.length > 1) {
            const cleanName = nameLine.replace(/\s*-\s*Organizer$/i, "").trim()
            if (cleanName.length > 1) {
              return { ...a, name: cleanName }
            }
          }
        }
        return a
      })
    }

    // Keep the original calendar title — don't replace it with attendee info
    const personName = summary
    const personTitle: string | undefined = undefined
    let personCompany: string | undefined

    // If we have attendees, use the first one's company
    if (attendees.length > 0 && attendees[0].company) {
      personCompany = attendees[0].company
    }

    if (description && !personCompany) {
      const companyMatch = description.match(/(?:company|org|organization):\s*(.+)/i)
      if (companyMatch) personCompany = companyMatch[1].trim()
    }

    events.push({
      title: summary,
      date: dt.date,
      time: dt.time,
      location,
      personName: personName || summary,
      personTitle,
      personCompany,
      attendees,
    })
  }

  return events
}

// POST: Import meetings from ICS data or a public calendar URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { icsData, calendarUrl, createdById } = body

    let icsText = icsData

    // If a URL was provided, fetch the ICS data from it
    if (!icsText && calendarUrl) {
      try {
        const res = await fetch(calendarUrl, {
          headers: { "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(15000),
        })
        if (!res.ok) {
          return NextResponse.json({ error: `Failed to fetch calendar: ${res.status} ${res.statusText}` }, { status: 400 })
        }
        icsText = await res.text()
        if (!icsText.includes("BEGIN:VCALENDAR")) {
          return NextResponse.json({ error: "URL did not return valid calendar data. Make sure it's a public .ics calendar link." }, { status: 400 })
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error"
        return NextResponse.json({ error: `Could not reach calendar URL: ${message}` }, { status: 400 })
      }
    }

    if (!icsText) {
      return NextResponse.json({ error: "Either icsData or calendarUrl is required" }, { status: 400 })
    }

    // Save the calendar URL for future syncs if provided
    if (calendarUrl) {
      await prisma.settings.upsert({
        where: { id: "default" },
        create: { calendarUrl },
        update: { calendarUrl },
      })
    }

    const events = parseICS(icsText)

    // Only import future events
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    const futureEvents = events.filter((e) => new Date(e.date) >= now)

    let imported = 0
    for (const event of futureEvents) {
      // Skip if we already have a meeting with the same title on the same date
      const existing = await prisma.meeting.findFirst({
        where: {
          title: event.title,
          date: new Date(event.date),
        },
      })
      if (existing) continue

      await prisma.meeting.create({
        data: {
          title: event.title,
          personName: event.personName || event.title,
          personTitle: event.personTitle || null,
          personCompany: event.personCompany || null,
          attendees: event.attendees.length > 0 ? JSON.stringify(event.attendees) : null,
          date: new Date(event.date),
          time: event.time || null,
          location: event.location || null,
          source: "CALENDAR_IMPORT",
          createdById: createdById || null,
        },
      })
      imported++
    }

    return NextResponse.json({ imported, total: futureEvents.length })
  } catch (error) {
    console.error("Error importing calendar:", error)
    return NextResponse.json({ error: "Failed to import calendar" }, { status: 500 })
  }
}
