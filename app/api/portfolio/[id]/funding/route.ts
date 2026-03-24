import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFundingData } from "@/lib/fundingService";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const portfolio = await prisma.portfolio.findUnique({
      where: { id },
      include: { company: true },
    });

    if (!portfolio) {
      return NextResponse.json(
        { error: "Portfolio entry not found" },
        { status: 404 }
      );
    }

    const fundingData = await getFundingData(
      portfolio.company.name,
      portfolio.company.domain ?? undefined
    );

    // Compute current valuation and MOIC if we have the data
    const newValuation = fundingData?.postMoneyValuation ?? null;
    let moic: number | null = null;
    if (newValuation && portfolio.entryValuation && portfolio.entryValuation > 0) {
      moic = newValuation / portfolio.entryValuation;
    }

    const updatedPortfolio = await prisma.portfolio.update({
      where: { id },
      data: {
        lastFundingRound: fundingData?.roundType ?? null,
        lastFundingAmount: fundingData?.amountRaised ?? null,
        lastFundingDate: fundingData?.date
          ? new Date(fundingData.date)
          : null,
        lastFundingValuation: newValuation,
        leadInvestor: fundingData?.leadInvestor ?? null,
        currentValuation: newValuation ?? portfolio.currentValuation,
        moic: moic ?? portfolio.moic,
        fundingSyncedAt: new Date(),
      },
      include: { company: true },
    });

    return NextResponse.json(updatedPortfolio);
  } catch (error) {
    console.error("Error refreshing funding data:", error);
    return NextResponse.json(
      { error: "Failed to refresh funding data" },
      { status: 500 }
    );
  }
}
