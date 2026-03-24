import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET: Fetch all targets, optionally filtered by quarter
export async function GET(request: NextRequest) {
  try {
    const quarter = request.nextUrl.searchParams.get("quarter")
    const where = quarter ? { quarter } : {}

    const targets = await prisma.quarterlyTarget.findMany({
      where,
      orderBy: { createdAt: "asc" },
    })

    // If no targets exist, seed with demo data for current quarter
    if (targets.length === 0) {
      const now = new Date()
      const q = `Q${Math.ceil((now.getMonth() + 1) / 3)} ${now.getFullYear()}`

      const seeds = [
        { title: "Deals Reviewed", target: 200, current: 0, unit: "deals", quarter: q, team: "Investment Team" },
        { title: "Founder Meetings", target: 80, current: 0, unit: "meetings", quarter: q, team: "Investment Team" },
        { title: "New Investments", target: 4, current: 0, unit: "investments", quarter: q, team: "Investment Team" },
        { title: "Podcast Episodes", target: 30, current: 0, unit: "episodes", quarter: q, team: "Media" },
        { title: "Portfolio Check-ins", target: 20, current: 0, unit: "check-ins", quarter: q, team: "Investment Team" },
      ]

      for (const seed of seeds) {
        await prisma.quarterlyTarget.create({ data: seed })
      }

      const seeded = await prisma.quarterlyTarget.findMany({ orderBy: { createdAt: "asc" } })
      return NextResponse.json(seeded)
    }

    return NextResponse.json(targets)
  } catch (error) {
    console.error("Error fetching quarterly targets:", error)
    return NextResponse.json([], { status: 500 })
  }
}

// POST: Create a new target
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, target, current, unit, quarter, team } = body

    if (!title || !target || !quarter) {
      return NextResponse.json({ error: "Title, target, and quarter are required" }, { status: 400 })
    }

    const entry = await prisma.quarterlyTarget.create({
      data: {
        title,
        target: parseFloat(target),
        current: current ? parseFloat(current) : 0,
        unit: unit || "",
        quarter,
        team: team || "All",
      },
    })

    return NextResponse.json(entry, { status: 201 })
  } catch (error) {
    console.error("Error creating quarterly target:", error)
    return NextResponse.json({ error: "Failed to create target" }, { status: 500 })
  }
}

// PATCH: Update a target (typically to update current progress)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...data } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    if (data.target !== undefined) data.target = parseFloat(data.target)
    if (data.current !== undefined) data.current = parseFloat(data.current)

    const updated = await prisma.quarterlyTarget.update({
      where: { id },
      data,
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Error updating quarterly target:", error)
    return NextResponse.json({ error: "Failed to update" }, { status: 500 })
  }
}

// DELETE: Remove a target
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    await prisma.quarterlyTarget.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting quarterly target:", error)
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 })
  }
}
