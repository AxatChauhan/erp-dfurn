import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySessionToken } from './lib/session';
import {
  buildEffectivePermissionMap,
  getFirstAllowedRoute,
} from './lib/rbac/permissions';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow static assets, images, manifest, auth APIs, public privacy notice, mobile APK distribution, and device-secret telephony hooks
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname === '/api/health' ||
    pathname === '/api/telephony/call-log' ||
    pathname === '/api/telephony/recording' ||
    pathname === '/api/telephony/site-photos' ||
    pathname === '/api/telephony/app-version' ||
    pathname === '/api/telephony/daily-digest' ||
    pathname === '/api/telephony/ai-verified-notify' ||
    pathname.startsWith('/api/mobile/download') ||
    pathname.startsWith('/download-app') ||
    pathname.startsWith('/downloads/') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/showcase') ||
    pathname.startsWith('/api/showcase') ||
    pathname === '/api/webhooks/razorpay' ||
    pathname === '/api/cron/d2c-expire-unpaid' ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    (!pathname.startsWith('/uploads/') &&
      !pathname.startsWith('/data/') &&
      /\.(png|jpg|jpeg|svg|webp|ico|gif|css|js|json|apk|glb|gltf)$/i.test(pathname))
  ) {
    return NextResponse.next();
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const token = bearerToken || request.cookies.get('auth_token')?.value;
  const session = token ? await verifySessionToken(token) : null;
  const isLoginPage = pathname.startsWith('/login');

  const permMap = session
    ? buildEffectivePermissionMap(
        session.role,
        null,
        session.permissions ? { overrides: session.permissions } : null
      )
    : null;

  // For API endpoints, return 401 JSON instead of redirecting to HTML login page
  if (pathname.startsWith('/api/')) {
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized: Authentication token is missing or invalid' },
        { status: 401 }
      );
    }

    // Hard Super Admin guard for Users & Access governance APIs
    if (pathname.startsWith('/api/users') && session.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden: Super Admin access required' },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // Page routes: Redirect unauthenticated requests to /login
  if (!session && !isLoginPage) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/' && pathname !== '/clients') {
      loginUrl.searchParams.set('redirect', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Page routes: Redirect authenticated users away from /login to their first permitted module
  if (session && isLoginPage && permMap) {
    return NextResponse.redirect(new URL(getFirstAllowedRoute(permMap), request.url));
  }

  // Hard Super Admin guard for /users
  if (session && (pathname === '/users' || pathname.startsWith('/users/'))) {
    if (session.role !== 'SUPER_ADMIN') {
      const target = permMap ? getFirstAllowedRoute(permMap) : '/lead-engine';
      return NextResponse.redirect(new URL(target, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - static file extensions (svg, png, jpg, jpeg, gif, webp, ico)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
