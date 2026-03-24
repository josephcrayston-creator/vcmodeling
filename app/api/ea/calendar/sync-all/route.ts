import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// POST: Re-sync all team members who have a saved calendar URL
export async function POST() {
  try {
    const members = await prisma.teamMember.findMany({
      where: { calendarUrl: { not: null } },
    })

    if (members.length === 0) {
      return NextResponse.json({ synced: 0, message: "No calendars connected" })
    }

    let totalImported = 0
    const results: { name: string; imported: number; error?: string }[] = []

    for (const member of members) {
      if (!member.calendarUrl) continue

      try {
        const url = member.calendarUrl.replace(/^webcal:\/\//, "https://")
        const res = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(15000),
        })

        if (!res.ok) {
          results.push({ name: member.name, imported: 0, error: `HTTP ${res.status}` })
          continue
        }

        const content = await res.text()
        if (!content.includes("BEGIN:VCALENDAR")) {
          results.push({ name: member.name, imported: 0, error: "Invalid calendar data" })
          continue
        }

        // Use the import endpoint logic inline
        const importRes = await fetch(new URL("/api/ea/calendar/import", process.env.NEXTAUTH_URL || "http://localhost:3000"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            icsContent: content,
            source: member.calendarSource || "SYNCED",
            createdById: member.id,
          }),
        })

        const importData = await importRes.json()
        const imported = importData.imported || 0
        totalImported += imported

        // Update sync timestamp
        await prisma.teamMember.update({
          where: { id: member.id },
          data: { calendarSyncedAt: new Date() },
        })

        results.push({ name: member.name, imported })
      } catch {
        results.push({ name: member.name, imported: 0, error: "Failed to fetch" })
      }
    }

    return NextResponse.json({ synced: totalImported, members: results })
  } catch (error) {
    console.error("Error syncing all calendars:", error)
    return NextResponse.json({ error: "Failed to sync calendars" }, { status: 500 })
  }
}
