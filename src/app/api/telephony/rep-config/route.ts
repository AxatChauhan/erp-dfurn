import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { assertSafeWebhookUrl } from '@/lib/telephony/webhook-security';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check Employee first if available, otherwise User
    let config = {
      telephonyEnabled: false,
      telephonyWebhookUrl: null as string | null,
      telephonyDeviceName: null as string | null,
      lastCallDispatchedAt: null as Date | null,
    };

    if (session.employeeId) {
      const emp = await prisma.employee.findUnique({
        where: { id: session.employeeId },
        select: {
          telephonyEnabled: true,
          telephonyWebhookUrl: true,
          telephonyDeviceName: true,
          lastCallDispatchedAt: true,
        },
      });
      if (emp) {
        config = {
          telephonyEnabled: emp.telephonyEnabled,
          telephonyWebhookUrl: emp.telephonyWebhookUrl,
          telephonyDeviceName: emp.telephonyDeviceName,
          lastCallDispatchedAt: emp.lastCallDispatchedAt,
        };
      }
    }

    // Fallback to User table if not configured in Employee
    if (!config.telephonyWebhookUrl) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          telephonyEnabled: true,
          telephonyWebhookUrl: true,
          telephonyDeviceName: true,
        },
      });
      if (user && user.telephonyWebhookUrl) {
        config.telephonyEnabled = user.telephonyEnabled;
        config.telephonyWebhookUrl = user.telephonyWebhookUrl;
        config.telephonyDeviceName = user.telephonyDeviceName;
      }
    }

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (err: any) {
    console.error('Telephony rep-config GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { telephonyEnabled, telephonyWebhookUrl, telephonyDeviceName, action } = body;

    // Test Ring Action: Send a test ping to the rep handset
    if (action === 'test-ring') {
      const webhookUrl = telephonyWebhookUrl?.trim();
      if (!webhookUrl) {
        return NextResponse.json(
          { error: "D'furn Dialer & Sync webhook URL is required to test ring" },
          { status: 400 }
        );
      }

      let safeUrl: URL;
      try {
        safeUrl = assertSafeWebhookUrl(webhookUrl);
      } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Unsafe webhook URL' }, { status: 400 });
      }

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const separator = safeUrl.toString().includes('?') ? '&' : '?';
        const pingUrl = `${safeUrl.toString()}${separator}action=TEST_PING&message=Dfurn+Telephony+Handset+Test+Ring&rep=${encodeURIComponent(session.name)}`;

        const response = await fetch(pingUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'TEST_PING',
            message: "D'furn Telephony Handset Test Ring",
            repName: session.name,
            timestamp: new Date().toISOString(),
          }),
          signal: controller.signal,
        }).catch(async () => {
          // If POST fails, try simple GET for handset webhook compatibility
          return await fetch(pingUrl, { method: 'GET', signal: controller.signal });
        });

        clearTimeout(timeoutId);

        return NextResponse.json({
          success: true,
          message: 'Test ring signal dispatched to handset',
          webhookStatus: response ? response.status : 200,
        });
      } catch (err: any) {
        return NextResponse.json({
          success: false,
          error: `Could not reach handset webhook: ${err.message || 'Request timed out'}`,
        }, { status: 502 });
      }
    }

    // Save Handset Configuration
    const cleanUrl = telephonyWebhookUrl ? telephonyWebhookUrl.trim() : null;
    if (cleanUrl) {
      try {
        assertSafeWebhookUrl(cleanUrl);
      } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Unsafe webhook URL' }, { status: 400 });
      }
    }
    const cleanDevice = telephonyDeviceName ? telephonyDeviceName.trim() : 'Company Mobile';
    const isEnabled = Boolean(telephonyEnabled);

    // Save to User
    await prisma.user.update({
      where: { id: session.userId },
      data: {
        telephonyEnabled: isEnabled,
        telephonyWebhookUrl: cleanUrl,
        telephonyDeviceName: cleanDevice,
      },
    });

    // Save to Employee if linked
    if (session.employeeId) {
      await prisma.employee.update({
        where: { id: session.employeeId },
        data: {
          telephonyEnabled: isEnabled,
          telephonyWebhookUrl: cleanUrl,
          telephonyDeviceName: cleanDevice,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Telephony handset configuration saved successfully',
      config: {
        telephonyEnabled: isEnabled,
        telephonyWebhookUrl: cleanUrl,
        telephonyDeviceName: cleanDevice,
      },
    });
  } catch (err: any) {
    console.error('Telephony rep-config POST error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
