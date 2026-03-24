import { prisma } from "@/lib/prisma"

export async function notifyMediaTeam(message: string, taskId?: string | null) {
  const mediaMembers = await prisma.teamMember.findMany({
    where: { team: "Media" },
    select: { id: true },
  })

  for (const member of mediaMembers) {
    await prisma.notification.create({
      data: {
        userId: member.id,
        message,
        taskId: taskId || null,
      },
    })
  }
}
