import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyDealTeam } from "@/lib/notifyDealTeam";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stage = searchParams.get("stage");

    const where = stage ? { stage } : {};

    const companies = await prisma.company.findMany({
      where,
      include: { emailThreads: true },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(companies);
  } catch (error) {
    console.error("Error fetching companies:", error);
    return NextResponse.json(
      { error: "Failed to fetch companies" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name, website, contactName, contactEmail, stage,
      founderName, founderContact, valuation, dealSize,
      roundSize, roundName, pitchDeckUrl, dataRoomUrl,
      dealOwner, oneLiner, sector, investmentStage,
    } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Company name is required" },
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

    const company = await prisma.company.create({
      data: {
        name,
        website: website || null,
        domain,
        contactName: contactName || null,
        contactEmail: contactEmail || null,
        founderName: founderName || null,
        founderContact: founderContact || null,
        valuation: valuation ? parseFloat(valuation) : null,
        dealSize: dealSize ? parseFloat(dealSize) : null,
        roundSize: roundSize ? parseFloat(roundSize) : null,
        roundName: roundName || null,
        pitchDeckUrl: pitchDeckUrl || null,
        dataRoomUrl: dataRoomUrl || null,
        dealOwner: dealOwner || null,
        oneLiner: oneLiner || null,
        sector: sector || null,
        investmentStage: investmentStage || null,
        stage: stage || "INBOX",
      },
      include: { emailThreads: true },
    });

    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error("Error creating company:", error);
    return NextResponse.json(
      { error: "Failed to create company" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, stage, rejectedAt, ...rest } = body;

    if (!id) {
      return NextResponse.json(
        { error: "Missing required field: id" },
        { status: 400 }
      );
    }

    // Get the old stage before updating
    const existing = stage ? await prisma.company.findUnique({ where: { id }, select: { stage: true, name: true } }) : null;

    const data: Record<string, unknown> = { ...rest };
    if (stage) data.stage = stage;
    if (rejectedAt) data.rejectedAt = new Date(rejectedAt);

    const company = await prisma.company.update({
      where: { id },
      data,
      include: { emailThreads: true },
    });

    // Notify media team when a deal changes stage
    if (stage && existing && existing.stage !== stage) {
      const stageLabels: Record<string, string> = {
        INBOX: "First Contact Made",
        REVIEWED: "Reviewed",
        MET: "Met With",
        DUE_DILIGENCE: "Due Diligence",
        CONTENTION: "Deals in Contention",
        INVEST: "Invest",
        INVESTED: "Invested",
        PASSED: "Passed",
      };
      const newLabel = stageLabels[stage] || stage;
      await notifyDealTeam(`Deal "${existing.name}" moved to ${newLabel}`);
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error updating company:", error);
    return NextResponse.json(
      { error: "Failed to update company" },
      { status: 500 }
    );
  }
}
