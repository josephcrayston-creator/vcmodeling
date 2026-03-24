import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET - fetch messages for a team
export async function GET(request: NextRequest) {
  const team = request.nextUrl.searchParams.get("team")
  if (!team) {
    return NextResponse.json({ error: "Team is required" }, { status: 400 })
  }

  try {
    const messages = await prisma.teamMessage.findMany({
      where: { team },
      orderBy: { createdAt: "asc" },
      take: 200,
    })
    return NextResponse.json(messages)
  } catch {
    return NextResponse.json([])
  }
}

// POST - send a message
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { team, authorId, authorName, authorInitials, content } = body

    if (!team || !authorId || !authorName || !content?.trim()) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 })
    }

    const message = await prisma.teamMessage.create({
      data: {
        team,
        authorId,
        authorName,
        authorInitials: authorInitials || authorName.split(" ").map((n: string) => n[0]).join("").toUpperCase(),
        content: content.trim(),
      },
    })

    return NextResponse.json(message)
  } catch (error) {
    console.error("Failed to send message:", error)
    return NextResponse.json({ error: "Failed to send" }, { status: 500 })
  }
}
