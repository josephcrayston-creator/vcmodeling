import { prisma } from "@/lib/prisma"

export async function notifyDealTeam(message: string, taskId?: string | null) {
  const dealMembers = await prisma.teamMember.findMany({
    where: { team: { not: "Media" } },
    select: { id: true },
  })

  for (const member of dealMembers) {
    await prisma.notification.create({
      data: {
        userId: member.id,
        message,
        taskId: taskId || null,
      },
    })
  }
}
