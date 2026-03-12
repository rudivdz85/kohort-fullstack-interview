import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';

type RouteParams = {
  params: Promise<{ appId: string; campaignId: string }>;
};

export async function PATCH(_request: Request, { params }: RouteParams) {
  const { appId, campaignId } = await params;

  const appIdNum = Number(appId);
  const campaignIdNum = Number(campaignId);

  if (Number.isNaN(appIdNum) || Number.isNaN(campaignIdNum)) {
    return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
  }

  try {
    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignIdNum, appId: appIdNum },
    });

    if (!campaign) {
      logger.warn('Star toggle failed — campaign not found', {
        appId: appIdNum,
        campaignId: campaignIdNum,
      });
      return NextResponse.json(
        { error: 'Campaign not found' },
        { status: 404 }
      );
    }

    const updated = await prisma.campaign.update({
      where: { id: campaignIdNum },
      data: { starred: !campaign.starred },
    });

    logger.info('Campaign star toggled', {
      campaignId: updated.id,
      campaignName: campaign.name,
      starred: updated.starred,
    });

    return NextResponse.json({ id: updated.id, starred: updated.starred });
  } catch (error) {
    logger.error('Failed to toggle campaign star', {
      appId: appIdNum,
      campaignId: campaignIdNum,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: 'Failed to update campaign' },
      { status: 500 }
    );
  }
}
