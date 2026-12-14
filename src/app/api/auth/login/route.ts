import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { signSessionToken, verifyPassword, hashPassword } from '@/lib/auth';
import { resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  getLoginThrottleKey,
  recordFailedLogin,
} from '@/lib/auth-rate-limit';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const username = (body.username ?? '').toString().trim();
    const password = (body.password ?? '').toString().trim();

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Please enter both username and password' },
        { status: 400 }
      );
    }

    const throttleKey = getLoginThrottleKey(req, username);
    const rateCheck = checkLoginRateLimit(throttleKey);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: `Too many failed login attempts. Try again in ${rateCheck.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const lowerUsername = username.toLowerCase();

    // 1. Attempt database lookup with case-insensitive search
    let user: any = null;
    const empSelect = {
      assignedCategories: true,
      isOnDuty: true,
      dutyStartedAt: true,
      dutyEndedAt: true,
    } as const;
    try {
      user = await prisma.user.findUnique({
        where: { username },
        include: { employee: { select: empSelect } },
      });
      if (!user) {
        user = await prisma.user.findFirst({
          where: {
            username: {
              equals: username,
              mode: 'insensitive',
            },
          },
          include: { employee: { select: empSelect } },
        });
      }
    } catch (dbErr) {
      console.error('Database connection warning during login:', dbErr);
    }

    // 2. Development-only fallback accounts (disabled in production builds)
    const BUILTIN_FALLBACKS: Record<string, { name: string; password: string[]; role: string }> =
      process.env.NODE_ENV !== 'production'
        ? {
            admin: { name: 'Super Admin', password: ['admin', 'admin123'], role: 'SUPER_ADMIN' },
            sales: { name: 'Sales Rep', password: ['sales', 'sales123'], role: 'SALES' },
          }
        : {};

    let authenticatedUser: { id: string; name: string; username: string; role: string; employeeId?: string | null } | null = null;

    if (user) {
      const dbPasswordMatch = verifyPassword(password, user.password);

      if (dbPasswordMatch) {
        const defaultSalesEmployeeId =
          lowerUsername === 'sales' ? '9a2d3839-aef2-47b3-a173-7026d8e3bd68' : null;

        authenticatedUser = {
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
          employeeId: user.employeeId || defaultSalesEmployeeId,
        };

        // If password was stored in plaintext, auto-upgrade to salted PBKDF2 hash
        if (!user.password.startsWith('pbkdf2:')) {
          prisma.user.update({
            where: { id: user.id },
            data: { password: hashPassword(password) },
          }).catch(() => {});
        }
      }
    }

    // Fallback authentication if user not found in DB or if DB was unreachable
    if (!authenticatedUser && BUILTIN_FALLBACKS[lowerUsername]) {
      const fallback = BUILTIN_FALLBACKS[lowerUsername];
      const fallbackPasswordMatch = fallback.password.some(
        (p) => p.toLowerCase() === password.toLowerCase() || p === body.password
      );

      if (fallbackPasswordMatch) {
        const defaultSalesEmployeeId =
          lowerUsername === 'sales' ? '9a2d3839-aef2-47b3-a173-7026d8e3bd68' : null;

        let createdId = `usr-${lowerUsername}`;
        try {
          const created = await prisma.user.upsert({
            where: { username: lowerUsername },
            update: {
              ...(defaultSalesEmployeeId ? { employeeId: defaultSalesEmployeeId } : {})
            },
            create: {
              username: lowerUsername,
              name: fallback.name,
              password: hashPassword(password),
              role: fallback.role,
              employeeId: defaultSalesEmployeeId,
            },
          });
          createdId = created.id;
        } catch {
          // If upsert fails (e.g. DB offline), use fallback ID
        }

        authenticatedUser = {
          id: createdId,
          name: fallback.name,
          username: lowerUsername,
          role: fallback.role,
          employeeId: defaultSalesEmployeeId,
        };
      }
    }

    if (!authenticatedUser) {
      recordFailedLogin(throttleKey);
      return NextResponse.json(
        { error: 'Invalid username or password' },
        { status: 401 }
      );
    }
    clearLoginFailures(throttleKey);

    // Resolve effective permissions for this role + individual user overrides
    const resolvedAccess = await resolveUserPermissionsFromDb(
      authenticatedUser.id,
      authenticatedUser.role
    );

    // Cryptographically sign the session token
    const signedToken = await signSessionToken({
      userId: authenticatedUser.id,
      username: authenticatedUser.username,
      name: authenticatedUser.name,
      role: authenticatedUser.role as any,
      employeeId: authenticatedUser.employeeId || null,
      permissions: resolvedAccess.permissions,
    });

    // Prepare response with token and employee duty/category snapshot to avoid second login round-trip
    const employeeMeta = (authenticatedUser as any).employee || null;
    const res = NextResponse.json({
      success: true,
      token: signedToken,
      role: authenticatedUser.role,
      name: authenticatedUser.name,
      id: authenticatedUser.id,
      employeeId: authenticatedUser.employeeId || null,
      assignedCategories: Array.isArray(employeeMeta?.assignedCategories)
        ? employeeMeta.assignedCategories
        : [],
      isOnDuty: Boolean(employeeMeta?.isOnDuty),
      dutyStartedAt: employeeMeta?.dutyStartedAt ? new Date(employeeMeta.dutyStartedAt).toISOString() : null,
      dutyEndedAt: employeeMeta?.dutyEndedAt ? new Date(employeeMeta.dutyEndedAt).toISOString() : null,
      permissions: resolvedAccess.permissions,
    });

    const cookieOptions = {
      path: '/',
      maxAge: 604800, // 7 days in seconds
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
    };

    // Set cookies directly on response
    res.cookies.set('auth_token', signedToken, {
      ...cookieOptions,
      httpOnly: false,
    });
    res.cookies.set('user_role', authenticatedUser.role, {
      ...cookieOptions,
      httpOnly: false,
    });
    res.cookies.set('user_name', authenticatedUser.name, {
      ...cookieOptions,
      httpOnly: false,
    });
    res.cookies.set('user_id', authenticatedUser.id, {
      ...cookieOptions,
      httpOnly: false,
    });
    if (authenticatedUser.employeeId) {
      res.cookies.set('employee_id', authenticatedUser.employeeId, {
        ...cookieOptions,
        httpOnly: false,
      });
    }

    return res;
  } catch (err: any) {
    console.error('Unexpected error in POST /api/auth/login:', err);
    return NextResponse.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
