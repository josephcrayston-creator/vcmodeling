import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// POST: Set a due date on all tasks matching a relatedId
export async function POST(request: NextRequest) {
  try {
    const { relatedId, dueDate } = await request.json()

    if (!relatedId || !dueDate) {
      return NextResponse.json({ error: "relatedId and dueDate required" }, { status: 400 })
    }

    await prisma.task.updateMany({
      where: { relatedId, completed: false },
      data: { dueDate: new Date(dueDate) },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error setting deadline:", error)
    return NextResponse.json({ error: "Failed to set deadline" }, { status: 500 })
  }
}
