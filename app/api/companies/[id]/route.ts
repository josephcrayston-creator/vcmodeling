import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyDealTeam } from "@/lib/notifyDealTeam";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const company = await prisma.company.findUnique({
      where: { id },
      include: { emailThreads: true },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(company);
  } catch (error) {
    console.error("Error fetching company:", error);
    return NextResponse.json(
      { error: "Failed to fetch company" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    // Get old stage before updating if stage is changing
    const existing = body.stage ? await prisma.company.findUnique({ where: { id }, select: { stage: true, name: true } }) : null;

    const company = await prisma.company.update({
      where: { id },
      data: body,
      include: { emailThreads: true },
    });

    // Notify media team when a deal changes stage
    if (body.stage && existing && existing.stage !== body.stage) {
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
      const newLabel = stageLabels[body.stage] || body.stage;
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    await prisma.company.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting company:", error);
    return NextResponse.json(
      { error: "Failed to delete company" },
      { status: 500 }
    );
  }
}
