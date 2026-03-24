import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const portfolioEntries = await prisma.portfolio.findMany({
      include: { company: true },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(portfolioEntries);
  } catch (error) {
    console.error("Error fetching portfolio:", error);
    return NextResponse.json(
      { error: "Failed to fetch portfolio" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      companyId, investmentAmount, roundName, roundSize, entryValuation,
      ownershipPct, shareType, notes, investedAt, fund,
    } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Missing required field: companyId" },
        { status: 400 }
      );
    }

    // Compute initial MOIC (1.0x at entry)
    const moic = 1.0;

    const [portfolio] = await prisma.$transaction([
      prisma.portfolio.create({
        data: {
          companyId,
          fund: fund || null,
          investedAt: investedAt ? new Date(investedAt) : new Date(),
          investmentAmount: investmentAmount ? parseFloat(investmentAmount) : null,
          roundName: roundName ?? null,
          roundSize: roundSize ? parseFloat(roundSize) : null,
          entryValuation: entryValuation ? parseFloat(entryValuation) : null,
          ownershipPct: ownershipPct ? parseFloat(ownershipPct) : null,
          shareType: shareType || null,
          currentValuation: entryValuation ? parseFloat(entryValuation) : null,
          moic,
          notes: notes ?? null,
        },
        include: { company: true },
      }),
      prisma.company.update({
        where: { id: companyId },
        data: { stage: "INVESTED" },
      }),
    ]);

    return NextResponse.json(portfolio, { status: 201 });
  } catch (error) {
    console.error("Error creating portfolio entry:", error);
    return NextResponse.json(
      { error: "Failed to create portfolio entry" },
      { status: 500 }
    );
  }
}
