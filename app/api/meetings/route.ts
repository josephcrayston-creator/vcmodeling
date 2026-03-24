import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET: Return all meetings
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const upcoming = searchParams.get("upcoming")

    const where: Record<string, unknown> = {}
    if (upcoming === "true") {
      where.date = { gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    }

    const meetings = await prisma.meeting.findMany({
      where,
      include: { createdBy: true },
      orderBy: { date: "asc" },
    })

    return NextResponse.json(meetings)
  } catch (error) {
    console.error("Error fetching meetings:", error)
    return NextResponse.json([], { status: 500 })
  }
}

// POST: Create a new meeting
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, personName, personTitle, personCompany, personLinkedIn, date, time, location, createdById } = body

    if (!title || !personName || !date) {
      return NextResponse.json({ error: "title, personName, and date are required" }, { status: 400 })
    }

    const meeting = await prisma.meeting.create({
      data: {
        title,
        personName,
        personTitle: personTitle || null,
        personCompany: personCompany || null,
        personLinkedIn: personLinkedIn || null,
        date: new Date(date),
        time: time || null,
        location: location || null,
        createdById: createdById || null,
      },
      include: { createdBy: true },
    })

    return NextResponse.json(meeting)
  } catch (error) {
    console.error("Error creating meeting:", error)
    return NextResponse.json({ error: "Failed to create meeting" }, { status: 500 })
  }
}

// DELETE: Remove a meeting
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    await prisma.meeting.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting meeting:", error)
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 })
  }
}
