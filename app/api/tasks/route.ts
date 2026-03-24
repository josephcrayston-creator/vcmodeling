import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId")

    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 })
    }

    // Tasks assigned to this user (To Do)
    const assignedTasks = await prisma.task.findMany({
      where: { assignedToId: userId },
      include: {
        assignedTo: { select: { id: true, name: true, initials: true } },
        createdBy: { select: { id: true, name: true, initials: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    // Tasks created by this user (Sent)
    const sentTasks = await prisma.task.findMany({
      where: { createdById: userId },
      include: {
        assignedTo: { select: { id: true, name: true, initials: true } },
        createdBy: { select: { id: true, name: true, initials: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ assignedTasks, sentTasks })
  } catch (error) {
    console.error("Error fetching tasks:", error)
    return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, description, assignedToId, createdById, type, relatedId, dueDate } = body

    if (!title || !assignedToId || !createdById) {
      return NextResponse.json(
        { error: "title, assignedToId, and createdById are required" },
        { status: 400 }
      )
    }

    const task = await prisma.task.create({
      data: {
        title,
        description: description || null,
        assignedToId,
        createdById,
        type: type || "GENERAL",
        relatedId: relatedId || null,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      include: {
        assignedTo: { select: { id: true, name: true, initials: true } },
        createdBy: { select: { id: true, name: true, initials: true } },
      },
    })

    // Notify the assignee (if not self-assigning)
    if (assignedToId !== createdById) {
      const creator = await prisma.teamMember.findUnique({ where: { id: createdById } })
      await prisma.notification.create({
        data: {
          userId: assignedToId,
          message: `${creator?.name || "Someone"} assigned you a task: "${title}"`,
          taskId: task.id,
        },
      })
    }

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error("Error creating task:", error)
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, completed, currentUserId } = body

    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 })
    }

    const existing = await prisma.task.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    })
    if (!existing) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }

    const task = await prisma.task.update({
      where: { id },
      data: { completed },
      include: {
        assignedTo: { select: { id: true, name: true, initials: true } },
        createdBy: { select: { id: true, name: true, initials: true } },
      },
    })

    // If task is completed and the completer is the assignee, notify the creator
    if (completed && currentUserId === existing.assignedToId && existing.createdById !== existing.assignedToId) {
      await prisma.notification.create({
        data: {
          userId: existing.createdById,
          message: `${existing.assignedTo.name} completed your task: "${existing.title}"`,
          taskId: task.id,
        },
      })
    }

    return NextResponse.json(task)
  } catch (error) {
    console.error("Error updating task:", error)
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 })
  }
}
