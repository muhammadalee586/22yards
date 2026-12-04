import { User } from '@/types';

const AUTH_ROUTE_PREFIXES = ['/login', '/register', '/reset-password'];

/**
 * Validates a `?next=` redirect target to ensure it stays on the same origin
 * and never loops back into authentication routes.
 */
export function getSafeNextPath(rawNext: string | null | undefined): string | null {
  if (!rawNext) return null;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  if (/[\u0000-\u001F\u007F]/.test(trimmed) || trimmed.includes('://')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return null;
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (AUTH_ROUTE_PREFIXES.some((prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`))) {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Resolves the safe post-authentication route based on user role and optional `?next=`.
 * Prevents `USER` accounts from being bounced to `/admin/*` via stale `?next=` values.
 */
export function getPostAuthRoute(
  role: User['role'] | undefined,
  rawNext: string | null | undefined
): string {
  const safeNext = getSafeNextPath(rawNext);
  const defaultRoute = role === 'OWNER' || role === 'ADMIN' ? '/admin' : '/dashboard';

  if (!safeNext) {
    return defaultRoute;
  }

  if ((safeNext === '/admin' || safeNext.startsWith('/admin/')) && role !== 'OWNER' && role !== 'ADMIN') {
    return '/dashboard';
  }

  return safeNext;
}
