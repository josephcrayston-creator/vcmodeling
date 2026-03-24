import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET: List tickets (optionally filter by status)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status")

    const where: Record<string, unknown> = {}
    if (status) where.status = status

    const tickets = await prisma.eATicket.findMany({
      where,
      include: { requestedBy: { select: { id: true, name: true, initials: true } } },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(tickets)
  } catch (error) {
    console.error("Error fetching EA tickets:", error)
    return NextResponse.json([], { status: 500 })
  }
}

// POST: Create a new ticket
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, description, eventName, eventDate, eventTime, eventLocation, priority, requestedById } = body

    if (!title || !requestedById) {
      return NextResponse.json({ error: "Title and requestedById are required" }, { status: 400 })
    }

    const ticket = await prisma.eATicket.create({
      data: {
        title,
        description: description || null,
        eventName: eventName || null,
        eventDate: eventDate ? new Date(eventDate) : null,
        eventTime: eventTime || null,
        eventLocation: eventLocation || null,
        priority: priority || "NORMAL",
        requestedById,
      },
      include: { requestedBy: { select: { id: true, name: true, initials: true } } },
    })

    return NextResponse.json(ticket)
  } catch (error) {
    console.error("Error creating EA ticket:", error)
    return NextResponse.json({ error: "Failed to create ticket" }, { status: 500 })
  }
}

// PATCH: Update ticket (complete, reopen, edit)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...data } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    // If completing, set completedAt
    if (data.status === "COMPLETED") {
      data.completedAt = new Date()
    } else if (data.status === "OPEN") {
      data.completedAt = null
    }

    // Handle date conversion
    if (data.eventDate) {
      data.eventDate = new Date(data.eventDate)
    }

    const ticket = await prisma.eATicket.update({
      where: { id },
      data,
      include: { requestedBy: { select: { id: true, name: true, initials: true } } },
    })

    return NextResponse.json(ticket)
  } catch (error) {
    console.error("Error updating EA ticket:", error)
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 })
  }
}

// DELETE: Remove a ticket
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    await prisma.eATicket.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting EA ticket:", error)
    return NextResponse.json({ error: "Failed to delete ticket" }, { status: 500 })
  }
}
