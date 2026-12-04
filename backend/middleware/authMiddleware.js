import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Provide a valid Bearer token.', 401, {
      code: 'AUTH_REQUIRED',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is empty.', 401, {
      code: 'AUTH_TOKEN_MISSING',
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw new AppError(
      err.name === 'TokenExpiredError'
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication token.',
      401,
      { code: 'AUTH_TOKEN_INVALID' }
    );
  }

  const user = await User.findById(decoded.sub).select('+revokedTokens');
  if (!user || !user.isActive) {
    throw new AppError('Account not found or inactive.', 401, {
      code: 'AUTH_ACCOUNT_INACTIVE',
    });
  }

  if ((user.tokenVersion || 0) !== (decoded.tokenVersion || 0)) {
    throw new AppError('Session has been invalidated. Please sign in again.', 401, {
      code: 'AUTH_SESSION_REVOKED',
    });
  }

  const isRevoked = (user.revokedTokens || []).some((entry) => entry.jti === decoded.jti);
  if (isRevoked) {
    throw new AppError('This session token has been logged out.', 401, {
      code: 'AUTH_TOKEN_LOGGED_OUT',
    });
  }

  // Always derive role and permissions from database record, never from client or JWT claim alone
  req.user = user;
  req.auth = {
    jti: decoded.jti,
    exp: decoded.exp,
  };

  next();
});
