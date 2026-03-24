import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET: List calendar events (optionally filter by month/year)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get("month")
    const year = searchParams.get("year")

    let where: Record<string, unknown> = {}
    if (month && year) {
      const start = new Date(parseInt(year), parseInt(month) - 1, 1)
      const end = new Date(parseInt(year), parseInt(month), 1)
      where = { date: { gte: start, lt: end } }
    }

    const events = await prisma.eACalendarEvent.findMany({
      where,
      include: { createdBy: { select: { id: true, name: true, initials: true } } },
      orderBy: { date: "asc" },
    })

    return NextResponse.json(events)
  } catch (error) {
    console.error("Error fetching EA calendar events:", error)
    return NextResponse.json([], { status: 500 })
  }
}

// POST: Create a calendar event
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, date, time, endTime, location, description, type, source, externalId, createdById } = body

    if (!title || !date) {
      return NextResponse.json({ error: "Title and date are required" }, { status: 400 })
    }

    const event = await prisma.eACalendarEvent.create({
      data: {
        title,
        date: new Date(date),
        time: time || null,
        endTime: endTime || null,
        location: location || null,
        description: description || null,
        type: type || "EVENT",
        source: source || "MANUAL",
        externalId: externalId || null,
        createdById: createdById || null,
      },
      include: { createdBy: { select: { id: true, name: true, initials: true } } },
    })

    return NextResponse.json(event)
  } catch (error) {
    console.error("Error creating EA calendar event:", error)
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 })
  }
}

// PATCH: Update a calendar event
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...data } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    if (data.date) data.date = new Date(data.date)

    const event = await prisma.eACalendarEvent.update({
      where: { id },
      data,
      include: { createdBy: { select: { id: true, name: true, initials: true } } },
    })

    return NextResponse.json(event)
  } catch (error) {
    console.error("Error updating EA calendar event:", error)
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 })
  }
}

// DELETE: Remove a calendar event
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    await prisma.eACalendarEvent.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting EA calendar event:", error)
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 })
  }
}
