import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stage = searchParams.get("stage");
    const podcast = searchParams.get("podcast");

    const where: Record<string, string> = {};
    if (stage) where.stage = stage;
    if (podcast && podcast !== "ALL") where.podcast = podcast;

    const guests = await prisma.podcastGuest.findMany({
      where,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(guests);
  } catch (error) {
    console.error("Error fetching podcast guests:", error);
    return NextResponse.json(
      { error: "Failed to fetch podcast guests" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, title, company, website, email, topic, podcast, stage } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    let domain: string | null = null;
    if (website) {
      try {
        const parsed = new URL(website.startsWith("http") ? website : `https://${website}`);
        domain = parsed.hostname.replace("www.", "");
      } catch {
        // ignore invalid URL
      }
    }

    const guest = await prisma.podcastGuest.create({
      data: { name, title, company, website, domain, email, topic, podcast: podcast || "20VC", stage: stage || "PROSPECTIVE" },
    });

    return NextResponse.json(guest, { status: 201 });
  } catch (error) {
    console.error("Error creating podcast guest:", error);
    return NextResponse.json(
      { error: "Failed to create podcast guest" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, stage } = body;

    if (!id || !stage) {
      return NextResponse.json(
        { error: "Missing required fields: id, stage" },
        { status: 400 }
      );
    }

    const guest = await prisma.podcastGuest.update({
      where: { id },
      data: { stage },
    });

    return NextResponse.json(guest);
  } catch (error) {
    console.error("Error updating podcast guest:", error);
    return NextResponse.json(
      { error: "Failed to update podcast guest" },
      { status: 500 }
    );
  }
}
