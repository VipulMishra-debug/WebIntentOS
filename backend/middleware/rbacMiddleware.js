import { AppError } from '../utils/AppError.js';
import { recordSecurityEvent } from '../services/auditService.js';

/**
 * Central RBAC Policy Matrix — enforced exclusively on the backend.
 */
export const ROLE_PERMISSIONS = {
  VIEWER: new Set([
    'products:read',
    'transactions:read',
    'reports:read',
    'history:read_own',
    'workflows:execute_read',
  ]),
  ANALYST: new Set([
    'products:read',
    'products:compare',
    'comparisons:write',
    'transactions:read',
    'investigations:write',
    'reports:read',
    'reports:generate',
    'reports:export',
    'history:read_own',
    'workflows:execute_read',
    'workflows:execute_write',
  ]),
  ADMIN: new Set([
    'products:read',
    'products:compare',
    'products:manage',
    'comparisons:write',
    'transactions:read',
    'investigations:write',
    'reports:read',
    'reports:generate',
    'reports:export',
    'reports:delete',
    'history:read_own',
    'history:read_all',
    'workflows:execute_read',
    'workflows:execute_write',
    'workflows:execute_admin',
    'security:read',
    'users:manage',
  ]),
};

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return perms.has(permission);
}

export function getPermissionsForRole(role) {
  return Array.from(ROLE_PERMISSIONS[role] || []);
}

export function requirePermission(permission, contextLabel = null) {
  return async (req, _res, next) => {
    try {
      const user = req.user;
      if (!user) {
        return next(
          new AppError('Authentication required.', 401, { code: 'AUTH_REQUIRED' })
        );
      }

      if (!hasPermission(user.role, permission)) {
        await recordSecurityEvent({
          eventType: 'PERMISSION_DENIED',
          severity: 'MEDIUM',
          blocked: true,
          user,
          toolName: contextLabel || permission,
          commandSnippet: req.body?.command || `${req.method} ${req.originalUrl}`,
          reason: `Role ${user.role} lacks required permission "${permission}".`,
          ipAddress: req.ip,
        });

        return next(
          new AppError(
            `Access denied: your current role (${user.role}) does not have the "${permission}" permission required for this operation.`,
            403,
            {
              code: 'PERMISSION_DENIED',
              details: {
                role: user.role,
                requiredPermission: permission,
              },
            }
          )
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireRole(...roles) {
  return async (req, _res, next) => {
    const user = req.user;
    if (!user) {
      return next(new AppError('Authentication required.', 401, { code: 'AUTH_REQUIRED' }));
    }
    if (!roles.includes(user.role)) {
      await recordSecurityEvent({
        eventType: 'PERMISSION_DENIED',
        severity: 'MEDIUM',
        blocked: true,
        user,
        commandSnippet: `${req.method} ${req.originalUrl}`,
        reason: `Role ${user.role} is not among authorized roles [${roles.join(', ')}].`,
        ipAddress: req.ip,
      });
      return next(
        new AppError(
          `Access denied: requires ${roles.join(' or ')} role (current role: ${user.role}).`,
          403,
          { code: 'ROLE_FORBIDDEN' }
        )
      );
    }
    return next();
  };
}
