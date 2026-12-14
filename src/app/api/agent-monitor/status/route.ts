import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export interface DeveloperStatusPayload {
  workStatus: 'LOGGED_IN' | 'LOGGED_OFF';
  statusMessage: string;
  shiftStartedAt: string;
  loggedOffAt: string | null;
  updatedAt: string;
}

const defaultStatus: DeveloperStatusPayload = {
  workStatus: 'LOGGED_IN',
  statusMessage: "Working on D'furn Dialer & Sync app",
  shiftStartedAt: new Date().toISOString(),
  loggedOffAt: null,
  updatedAt: new Date().toISOString(),
};

const STATUS_FILE_PATH = path.join(process.cwd(), 'public', 'data', 'developer-status.json');

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session || session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }
    const isVercel = Boolean(process.env.VERCEL);

    // 1. Try local file if not on Vercel
    if (!isVercel && fs.existsSync(STATUS_FILE_PATH)) {
      try {
        const raw = fs.readFileSync(STATUS_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        return NextResponse.json(parsed);
      } catch {
        // Fallback to DB
      }
    }

    // 2. Try Supabase
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(`
        SELECT data FROM antigravity_conversations WHERE id = 'developer_presence' LIMIT 1
      `);
      if (rows && rows.length > 0 && rows[0].data) {
        const data = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
        return NextResponse.json(data);
      }
    } catch (e) {
      console.warn('DB presence fetch error:', (e as Error).message);
    }

    // 3. Fallback to reading file or default
    if (fs.existsSync(STATUS_FILE_PATH)) {
      const raw = fs.readFileSync(STATUS_FILE_PATH, 'utf8');
      return NextResponse.json(JSON.parse(raw));
    }

    return NextResponse.json(defaultStatus);
  } catch (error) {
    return NextResponse.json(defaultStatus);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAuthenticatedSession(request);
    if (!session || session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }
    const body = await request.json();
    const newStatus: DeveloperStatusPayload = {
      workStatus: body.workStatus === 'LOGGED_OFF' ? 'LOGGED_OFF' : 'LOGGED_IN',
      statusMessage: (body.statusMessage || '').trim() || 'Working on scheduled engineering tasks',
      shiftStartedAt: body.shiftStartedAt || new Date().toISOString(),
      loggedOffAt: body.workStatus === 'LOGGED_OFF' ? (body.loggedOffAt || new Date().toISOString()) : null,
      updatedAt: new Date().toISOString(),
    };

    // 1. Save to local file
    try {
      const dir = path.dirname(STATUS_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(STATUS_FILE_PATH, JSON.stringify(newStatus, null, 2), 'utf8');
    } catch (err) {
      console.warn('Failed to write local status file:', err);
    }

    // 2. Upsert to Supabase
    try {
      await prisma.$executeRawUnsafe(
        `INSERT INTO antigravity_conversations 
         (id, title, status, latest_answer, data, updated_at)
         VALUES ('developer_presence', 'Developer Presence', $1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET 
           status = EXCLUDED.status,
           latest_answer = EXCLUDED.latest_answer,
           data = EXCLUDED.data,
           updated_at = NOW()`,
        newStatus.workStatus,
        newStatus.statusMessage,
        JSON.stringify(newStatus)
      );
    } catch (dbErr) {
      console.warn('Failed to sync presence to Supabase:', (dbErr as Error).message);
    }

    return NextResponse.json({
      success: true,
      status: newStatus,
    });
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
