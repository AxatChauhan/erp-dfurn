import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const rawPath = String(body?.path || '/showcase').slice(0, 120);
  const source = String(body?.source || 'Direct').slice(0, 40);
  const campaign = String(body?.campaign || '').slice(0, 60);
  const ua = req.headers.get('user-agent') || '';
  const device = /mobile|android|iphone/i.test(ua) ? 'mobile' : 'desktop';
  const day = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

  await prisma.d2cPageView
    .upsert({
      where: {
        day_path_country_region_city_source_campaign_device: {
          day,
          path: rawPath,
          country: 'IN',
          region: '',
          city: '',
          source,
          campaign,
          device,
        },
      },
      create: {
        day,
        path: rawPath,
        country: 'IN',
        region: '',
        city: '',
        source,
        campaign,
        device,
        views: 1,
      },
      update: { views: { increment: 1 } },
    })
    .catch(() => null);

  return NextResponse.json({ ok: true });
}
