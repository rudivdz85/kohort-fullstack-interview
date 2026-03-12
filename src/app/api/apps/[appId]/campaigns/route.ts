import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { calculatePercentageChange, isThresholdBreached } from '@/lib/metrics';
import { NextResponse } from 'next/server';

const THRESHOLD = 10;

type RouteParams = { params: Promise<{ appId: string }> };

interface MetricPeriod {
  spend: number;
  installs: number;
  revenue: number;
  cpi: number;
}

interface CampaignSummary {
  id: number;
  name: string;
  network: string;
  platform: string;
  starred: boolean;
  currentSpend: number;
  baselineSpend: number;
  spendChange: number;
  spendBreached: boolean;
  currentInstalls: number;
  baselineInstalls: number;
  installsChange: number;
  installsBreached: boolean;
  currentCpi: number;
  baselineCpi: number;
  cpiChange: number;
  cpiBreached: boolean;
  currentRevenue: number;
  baselineRevenue: number;
  revenueChange: number;
  revenueBreached: boolean;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { appId } = await params;
  const appIdNum = Number(appId);

  if (Number.isNaN(appIdNum)) {
    return NextResponse.json({ error: 'Invalid app ID' }, { status: 400 });
  }

  try {
    const app = await prisma.app.findUnique({
      where: { id: appIdNum },
    });

    if (!app) {
      logger.warn('App not found', { appId: appIdNum });
      return NextResponse.json({ error: 'App not found' }, { status: 404 });
    }

    const campaigns = await prisma.campaign.findMany({
      where: { appId: appIdNum },
      orderBy: [{ starred: 'desc' }, { name: 'asc' }],
      include: {
        metrics: {
          orderBy: { date: 'desc' },
          take: 14,
        },
      },
    });

    logger.info('Fetching campaign summaries', {
      appId: appIdNum,
      appName: app.name,
      campaignCount: campaigns.length,
    });

    const summaries: CampaignSummary[] = campaigns.map((campaign) => {
      // Sort metrics newest-first, then split into two 7-day windows:
      // - current: most recent 7 days (performance being evaluated)
      // - baseline: prior 7 days (comparison reference)
      const sorted = [...campaign.metrics].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      const currentMetrics = sorted.slice(0, 7);
      const baselineMetrics = sorted.slice(7, 14);

      const sumField = (
        arr: typeof currentMetrics,
        key: 'spend' | 'installs' | 'revenue'
      ): number => arr.reduce((acc, m) => acc + m[key], 0);

      const current: MetricPeriod = {
        spend: sumField(currentMetrics, 'spend'),
        installs: sumField(currentMetrics, 'installs'),
        revenue: sumField(currentMetrics, 'revenue'),
        // CPI (Cost Per Install) = total spend / total installs for the period
        cpi: 0,
      };
      current.cpi = current.installs > 0 ? current.spend / current.installs : 0;

      const baseline: MetricPeriod = {
        spend: sumField(baselineMetrics, 'spend'),
        installs: sumField(baselineMetrics, 'installs'),
        revenue: sumField(baselineMetrics, 'revenue'),
        cpi: 0,
      };
      baseline.cpi =
        baseline.installs > 0 ? baseline.spend / baseline.installs : 0;

      const spendChange = calculatePercentageChange(current.spend, baseline.spend);
      const installsChange = calculatePercentageChange(current.installs, baseline.installs);
      const cpiChange = calculatePercentageChange(current.cpi, baseline.cpi);
      const revenueChange = calculatePercentageChange(current.revenue, baseline.revenue);

      const round2 = (n: number): number => Math.round(n * 100) / 100;

      return {
        id: campaign.id,
        name: campaign.name,
        network: campaign.network,
        platform: campaign.platform,
        starred: campaign.starred,
        currentSpend: round2(current.spend),
        baselineSpend: round2(baseline.spend),
        spendChange,
        spendBreached: isThresholdBreached(spendChange, THRESHOLD),
        currentInstalls: current.installs,
        baselineInstalls: baseline.installs,
        installsChange,
        installsBreached: isThresholdBreached(installsChange, THRESHOLD),
        currentCpi: round2(current.cpi),
        baselineCpi: round2(baseline.cpi),
        cpiChange,
        cpiBreached: isThresholdBreached(cpiChange, THRESHOLD),
        currentRevenue: round2(current.revenue),
        baselineRevenue: round2(baseline.revenue),
        revenueChange,
        revenueBreached: isThresholdBreached(revenueChange, THRESHOLD),
      };
    });

    logger.info('Campaign summaries computed', {
      appId: appIdNum,
      summaries: summaries.map((s) => ({
        name: s.name,
        starred: s.starred,
        breaches: {
          spend: s.spendBreached,
          installs: s.installsBreached,
          cpi: s.cpiBreached,
          revenue: s.revenueBreached,
        },
      })),
    });

    return NextResponse.json({ appName: app.name, campaigns: summaries });
  } catch (error) {
    logger.error('Failed to fetch campaigns', {
      appId: appIdNum,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Failed to fetch campaigns' },
      { status: 500 }
    );
  }
}
