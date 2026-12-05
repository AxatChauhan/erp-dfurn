import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const employees = await prisma.employee.findMany({
      where: { isActive: true, user: { isNot: null } },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        employeeCode: true,
        designation: true,
      },
    });

    const salespersons = employees.map((e) => ({
      id: e.id,
      name: e.name,
      employeeCode: e.employeeCode,
      role: e.designation,
    }));

    return NextResponse.json({ salespersons });
  } catch (error: any) {
    console.error('Error fetching salespersons:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch salespersons' }, { status: 500 });
  }
}
