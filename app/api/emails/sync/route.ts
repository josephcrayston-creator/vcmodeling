import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchEmails } from "@/lib/gmailService";
import { analyzeEmail } from "@/lib/claudeService";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.accessToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await prisma.settings.upsert({
      where: { id: "default" },
      create: { id: "default" },
      update: {},
    });

    const apiKey = process.env.ANTHROPIC_API_KEY ?? settings.anthropicKey;

    const emails = await fetchEmails(session.accessToken);

    let syncedCount = 0;
    const companyDomains = new Set<string>();

    for (const email of emails) {
      const analysis = await analyzeEmail(email.subject, email.body, email.from, apiKey ?? undefined);
      if (!analysis) continue;

      const domain = extractDomain(analysis.website ?? analysis.contactEmail);

      let company;

      if (domain) {
        company = await prisma.company.upsert({
          where: { domain },
          create: {
            name: analysis.companyName ?? "Unknown Company",
            domain,
            website: analysis.website,
            contactName: analysis.contactName,
            contactEmail: analysis.contactEmail,
            emailSummary: analysis.summary,
            stage: "INBOX",
          },
          update: {
            contactName: analysis.contactName ?? undefined,
            contactEmail: analysis.contactEmail ?? undefined,
            emailSummary: analysis.summary ?? undefined,
          },
        });

        companyDomains.add(domain);
      } else {
        company = await prisma.company.create({
          data: {
            name: analysis.companyName ?? "Unknown Company",
            website: analysis.website,
            contactName: analysis.contactName,
            contactEmail: analysis.contactEmail,
            emailSummary: analysis.summary,
            stage: "INBOX",
          },
        });
      }

      await prisma.emailThread.upsert({
        where: { gmailId: email.id },
        create: {
          gmailId: email.id,
          subject: email.subject ?? "",
          snippet: email.snippet,
          receivedAt: new Date(email.date),
          companyId: company.id,
        },
        update: {
          subject: email.subject ?? "",
          snippet: email.snippet,
        },
      });

      syncedCount++;
    }

    await prisma.settings.upsert({
      where: { id: "default" },
      create: { id: "default", lastSyncAt: new Date() },
      update: { lastSyncAt: new Date() },
    });

    return NextResponse.json({
      synced: syncedCount,
      companies: companyDomains.size,
    });
  } catch (error) {
    console.error("Email sync error:", error);
    return NextResponse.json(
      { error: "Failed to sync emails" },
      { status: 500 }
    );
  }
}

function extractDomain(value?: string | null): string | null {
  if (!value) return null;

  try {
    if (value.includes("@")) {
      const emailDomain = value.split("@")[1];
      return emailDomain?.toLowerCase() ?? null;
    }

    const url = value.startsWith("http") ? value : `https://${value}`;
    const hostname = new URL(url).hostname.replace(/^www\./, "");
    return hostname.toLowerCase();
  } catch {
    return null;
  }
}
