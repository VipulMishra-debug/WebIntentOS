import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { registerSchema, loginSchema } from '../validators/authValidators.js';
import { getPermissionsForRole } from '../middleware/rbacMiddleware.js';
import { recordSecurityEvent, recordActionLog } from '../services/auditService.js';

function signUserToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
      jti,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
  return { token, jti };
}

export const register = asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed during registration.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const { name, email, password, department } = parsed.data;
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, {
      code: 'EMAIL_EXISTS',
    });
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);

  // Security enforcement: self-registration ALWAYS creates a VIEWER role.
  // Elevated roles can only be granted by an authenticated ADMIN.
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'VIEWER',
    department: department || 'Enterprise Operations',
  });

  const { token } = signUserToken(user);

  await recordSecurityEvent({
    eventType: 'AUTH_REGISTER',
    severity: 'INFO',
    blocked: false,
    user,
    reason: 'New VIEWER account registered via /api/auth/register.',
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    token,
    user: user.toSafeProfile(),
    permissions: getPermissionsForRole(user.role),
  });
});

export const login = asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid login credentials format.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email }).select('+passwordHash +revokedTokens');

  if (!user || !user.isActive) {
    await recordSecurityEvent({
      eventType: 'AUTH_FAILED',
      severity: 'LOW',
      blocked: true,
      userEmail: email,
      reason: 'Login failed: account does not exist or is inactive.',
      ipAddress: req.ip,
    });
    throw new AppError('Invalid email or password.', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await recordSecurityEvent({
      eventType: 'AUTH_FAILED',
      severity: 'MEDIUM',
      blocked: true,
      user,
      reason: 'Login failed: incorrect password.',
      ipAddress: req.ip,
    });
    throw new AppError('Invalid email or password.', 401, {
      code: 'INVALID_CREDENTIALS',
    });
  }

  // Prune expired revoked tokens cleanly
  const now = new Date();
  user.revokedTokens = (user.revokedTokens || []).filter((t) => t.expiresAt > now);
  user.lastLoginAt = now;
  await user.save();

  const { token } = signUserToken(user);

  await recordSecurityEvent({
    eventType: 'AUTH_LOGIN',
    severity: 'INFO',
    blocked: false,
    user,
    reason: `Authenticated session started (${user.role}).`,
    ipAddress: req.ip,
  });

  await recordActionLog({
    user,
    toolName: 'authSession',
    action: 'LOGIN',
    outcome: 'SUCCESS',
    ipAddress: req.ip,
    details: `User ${user.email} signed in with role ${user.role}.`,
  });

  res.status(200).json({
    success: true,
    token,
    user: user.toSafeProfile(),
    permissions: getPermissionsForRole(user.role),
  });
});

export const logout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+revokedTokens');
  if (user && req.auth?.jti) {
    const expiresAt = req.auth.exp
      ? new Date(req.auth.exp * 1000)
      : new Date(Date.now() + 8 * 60 * 60 * 1000);
    user.revokedTokens = [
      ...(user.revokedTokens || []).filter((t) => t.expiresAt > new Date()),
      { jti: req.auth.jti, expiresAt },
    ];
    await user.save();
  }

  await recordSecurityEvent({
    eventType: 'AUTH_LOGOUT',
    severity: 'INFO',
    blocked: false,
    user: req.user,
    reason: 'User terminated authenticated session and token was revoked.',
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Signed out successfully and token invalidated.',
  });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toSafeProfile(),
    permissions: getPermissionsForRole(req.user.role),
  });
});
