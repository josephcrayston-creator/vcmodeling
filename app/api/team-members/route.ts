import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { TEAM_MEMBERS } from "@/lib/utils"

export async function GET() {
  try {
    // Auto-seed if empty
    const count = await prisma.teamMember.count()
    if (count === 0) {
      const seeds: Record<string, { email: string; team: string; role: string }> = {
        "Charlie Stebbings": { email: "charlie@20vc.com", team: "Media", role: "Media Team" },
        "Harry Stebbings": { email: "harry@20vc.com", team: "Investment Team", role: "Managing Partner" },
        "Kieran Hill": { email: "kieran@20vc.com", team: "Investment Team", role: "Partner" },
        "Paul Bonnet": { email: "paul@20vc.com", team: "Investment Team", role: "Partner" },
        "Alexandre Dewez": { email: "alexandre@20vc.com", team: "Investment Team", role: "Partner" },
        "Julien Codorniou": { email: "julien@20vc.com", team: "Investment Team", role: "Partner" },
        "Kitty Mayo": { email: "kitty@20vc.com", team: "Investment Team", role: "Partner" },
      }
      for (const m of TEAM_MEMBERS) {
        const seed = seeds[m.value] || { email: `${m.value.split(" ")[0].toLowerCase()}@20vc.com`, team: "Investment Team", role: "" }
        await prisma.teamMember.create({
          data: {
            name: m.value,
            email: seed.email,
            initials: m.initials,
            team: seed.team,
            role: seed.role,
          },
        })
      }
    }

    const members = await prisma.teamMember.findMany({
      orderBy: { name: "asc" },
    })
    return NextResponse.json(members)
  } catch (error) {
    console.error("Error fetching team members:", error)
    return NextResponse.json([], { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, email, team, role } = body

    if (!name || !email) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 })
    }

    const nameParts = name.trim().split(" ")
    const initials = nameParts.length >= 2
      ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase()

    const member = await prisma.teamMember.create({
      data: {
        name: name.trim(),
        email: email.trim(),
        initials,
        team: team || "Investment Team",
        role: role || null,
      },
    })

    return NextResponse.json(member, { status: 201 })
  } catch (error) {
    console.error("Error creating team member:", error)
    return NextResponse.json({ error: "Failed to create team member" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, team, role } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    const data: Record<string, unknown> = {}
    if (team !== undefined) data.team = team
    if (role !== undefined) data.role = role
    if (body.calendarUrl !== undefined) data.calendarUrl = body.calendarUrl || null
    if (body.calendarSource !== undefined) data.calendarSource = body.calendarSource || null
    if (body.calendarSyncedAt !== undefined) data.calendarSyncedAt = body.calendarSyncedAt ? new Date(body.calendarSyncedAt) : null

    const updated = await prisma.teamMember.update({
      where: { id },
      data,
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Error updating team member:", error)
    return NextResponse.json({ error: "Failed to update" }, { status: 500 })
  }
}
