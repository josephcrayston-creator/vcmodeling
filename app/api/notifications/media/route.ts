import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyMediaTeam } from "@/lib/notifyMediaTeam";

export async function POST(request: NextRequest) {
  try {
    const { message, taskId, createTask } = await request.json();

    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // If createTask is provided, create tasks for all media team members
    if (createTask) {
      const mediaMembers = await prisma.teamMember.findMany({
        where: { team: "Media" },
        select: { id: true },
      });

      // Use the first media member as the "creator" or fall back to any team member
      const creator = await prisma.teamMember.findFirst({
        where: { team: { not: "Media" } },
        select: { id: true },
      });
      const createdById = createTask.createdById || creator?.id || mediaMembers[0]?.id;

      if (createdById) {
        for (const member of mediaMembers) {
          const task = await prisma.task.create({
            data: {
              title: createTask.title,
              description: createTask.description || null,
              assignedToId: member.id,
              createdById,
              type: "PODCAST",
              relatedId: createTask.relatedId || null,
              dueDate: createTask.dueDate ? new Date(createTask.dueDate) : null,
            },
          });

          // Notify with the task ID linked
          await prisma.notification.create({
            data: {
              userId: member.id,
              message,
              taskId: task.id,
            },
          });
        }

        return NextResponse.json({ success: true });
      }
    }

    await notifyMediaTeam(message, taskId || null);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error notifying media team:", error);
    return NextResponse.json(
      { error: "Failed to notify media team" },
      { status: 500 }
    );
  }
}
