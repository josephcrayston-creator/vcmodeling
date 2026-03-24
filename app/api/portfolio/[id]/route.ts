import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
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

    return NextResponse.json(portfolio);
  } catch (error) {
    console.error("Error fetching portfolio entry:", error);
    return NextResponse.json(
      { error: "Failed to fetch portfolio entry" },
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

    const portfolio = await prisma.portfolio.update({
      where: { id },
      data: body,
      include: { company: true },
    });

    return NextResponse.json(portfolio);
  } catch (error) {
    console.error("Error updating portfolio entry:", error);
    return NextResponse.json(
      { error: "Failed to update portfolio entry" },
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

    const portfolio = await prisma.portfolio.findUnique({
      where: { id },
    });

    if (!portfolio) {
      return NextResponse.json(
        { error: "Portfolio entry not found" },
        { status: 404 }
      );
    }

    await prisma.$transaction([
      prisma.portfolio.delete({
        where: { id },
      }),
      prisma.company.update({
        where: { id: portfolio.companyId },
        data: { stage: "DUE_DILIGENCE" },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting portfolio entry:", error);
    return NextResponse.json(
      { error: "Failed to delete portfolio entry" },
      { status: 500 }
    );
  }
}
