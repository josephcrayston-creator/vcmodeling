import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { google } from "googleapis"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// POST: Sync events from Google Calendar
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.accessToken) {
      return NextResponse.json(
        { error: "Not authenticated. Please sign in with Google first." },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { createdById } = body

    const auth = new google.auth.OAuth2()
    auth.setCredentials({ access_token: session.accessToken as string })

    const calendar = google.calendar({ version: "v3", auth })

    // Fetch events from the next 3 months
    const now = new Date()
    const threeMonthsFromNow = new Date()
    threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3)

    const response = await calendar.events.list({
      calendarId: "primary",
      timeMin: now.toISOString(),
      timeMax: threeMonthsFromNow.toISOString(),
      maxResults: 250,
      singleEvents: true,
      orderBy: "startTime",
    })

    const googleEvents = response.data.items || []
    let synced = 0

    for (const event of googleEvents) {
      if (!event.summary || !event.start) continue

      const eventDate = event.start.dateTime || event.start.date
      if (!eventDate) continue

      const externalId = event.id || null

      // Skip if already synced (by externalId)
      if (externalId) {
        const existing = await prisma.eACalendarEvent.findFirst({
          where: { externalId, source: "GOOGLE" },
        })
        if (existing) continue
      }

      // Parse time from dateTime
      let time: string | null = null
      let endTime: string | null = null
      if (event.start.dateTime) {
        const startDate = new Date(event.start.dateTime)
        time = startDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
      }
      if (event.end?.dateTime) {
        const endDate = new Date(event.end.dateTime)
        endTime = endDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
      }

      // Determine event type from keywords
      let type = "EVENT"
      const summary = event.summary.toLowerCase()
      if (summary.includes("meeting") || summary.includes("call") || summary.includes("sync")) type = "MEETING"
      else if (summary.includes("flight") || summary.includes("travel") || summary.includes("train")) type = "TRAVEL"
      else if (summary.includes("dinner") || summary.includes("lunch") || summary.includes("breakfast")) type = "DINNER"

      await prisma.eACalendarEvent.create({
        data: {
          title: event.summary,
          date: new Date(eventDate),
          time,
          endTime,
          location: event.location || null,
          description: event.description?.slice(0, 500) || null,
          type,
          source: "GOOGLE",
          externalId,
          createdById: createdById || null,
        },
      })
      synced++
    }

    return NextResponse.json({ synced, total: googleEvents.length })
  } catch (error: unknown) {
    console.error("Error syncing Google Calendar:", error)
    const message = error instanceof Error ? error.message : "Failed to sync"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
