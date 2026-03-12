import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';

interface AppListItem {
  id: number;
  name: string;
  companyName: string;
  campaignCount: number;
}

export async function GET() {
  try {
    const apps = await prisma.app.findMany({
      include: {
        company: true,
        _count: { select: { campaigns: true } },
      },
    });

    const result: AppListItem[] = apps.map((app) => ({
      id: app.id,
      name: app.name,
      companyName: app.company.name,
      campaignCount: app._count.campaigns,
    }));

    logger.info('Fetched apps list', { count: result.length });

    return NextResponse.json(result);
  } catch (error) {
    logger.error('Failed to fetch apps', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Failed to fetch apps' },
      { status: 500 }
    );
  }
}
