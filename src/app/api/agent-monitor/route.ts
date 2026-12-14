import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session || session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }
    const isVercel = Boolean(process.env.VERCEL);
    const jsonPath = path.join(process.cwd(), 'public', 'data', 'agent-conversations.json');

    // 1. If running locally, the local JSON is continuously updated by the background watcher
    if (!isVercel && fs.existsSync(jsonPath)) {
      try {
        const raw = fs.readFileSync(jsonPath, 'utf8');
        const parsed = JSON.parse(raw);
        return NextResponse.json({
          ...parsed,
          source: 'local_live_sync',
        });
      } catch {
        // Fallback to database if file is being written
      }
    }

    // 2. Query Supabase (Primary in Vercel Cloud, secondary locally)
    try {
      const dbRows: any[] = await prisma.$queryRawUnsafe(`
        SELECT id, title, status, last_modified, step_count, processes_count, answers_count, latest_answer, data, updated_at
        FROM antigravity_conversations
        WHERE status LIKE '%ACTIVE%' OR status LIKE '%RUNNING%'
        ORDER BY last_modified DESC
        LIMIT 5
      `);

      if (dbRows && dbRows.length > 0) {
        const conversations = dbRows.map((r) => {
          return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
        });

        const activeCount = conversations.filter((c: any) => c.status === 'ACTIVE').length;
        const totalActions = conversations.reduce((acc: number, c: any) => acc + (c.metrics?.totalActions || c.metrics?.toolsCount || 0), 0);
        const totalFilesModified = conversations.reduce((acc: number, c: any) => acc + (c.metrics?.filesModified || 0), 0);

        return NextResponse.json({
          source: 'supabase_cloud',
          updatedAt: dbRows[0]?.updated_at || new Date().toISOString(),
          project: 'optimistic-carson',
          company: "D'furn Modular Systems",
          isWorking: activeCount > 0,
          activeCount,
          totalActions,
          totalFilesModified,
          conversations,
        });
      }
    } catch (dbErr) {
      console.warn('DB fetch skipped/failed:', (dbErr as Error).message);
    }

    // 3. Fallback to static JSON file if DB didn't return
    if (fs.existsSync(jsonPath)) {
      const raw = fs.readFileSync(jsonPath, 'utf8');
      const parsed = JSON.parse(raw);
      return NextResponse.json({
        ...parsed,
        source: 'static_snapshot',
      });
    }

    return NextResponse.json({
      isWorking: false,
      activeCount: 0,
      conversations: [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session || session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({
        success: false,
        message: 'Local telemetry sync script execution is disabled in production.',
      }, { status: 403 });
    }
    const scriptPath = path.join(process.cwd(), 'scripts', 'sync-agent-monitor.py');
    const pushPath = path.join(process.cwd(), 'scripts', 'push-to-supabase.ts');

    if (fs.existsSync(scriptPath)) {
      await execPromise(`python "${scriptPath}"`);

      if (fs.existsSync(pushPath)) {
        await execPromise(`npx tsx "${pushPath}"`);
      }

      return NextResponse.json({
        success: true,
        message: 'Telemetry auto-synced to Supabase Cloud!',
        syncedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: false,
      message: 'Cloud environment. Telemetry is read from Supabase.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
