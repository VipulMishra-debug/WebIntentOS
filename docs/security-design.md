# WebIntentOS · IntentGuard Security Design

IntentGuard enforces defense-in-depth across AI orchestration, REST APIs, database queries, and frontend rendering.

## 1. Zero-Trust Backend Authorization (RBAC)
- Roles: `VIEWER`, `ANALYST`, `ADMIN` (defined in `backend/middleware/rbacMiddleware.js`).
- JWTs are validated against MongoDB on every request (`authMiddleware.js`). `req.user.role` is **always** read from the live `User` document — never trusted from client payloads or AI responses.
- Self-registration (`/api/auth/register`) unconditionally assigns `VIEWER`.
- Logout revokes the token's `jti` on the server; admin role updates increment `tokenVersion` to invalidate active tokens immediately.

## 2. Prompt Injection Containment (Structural + Guarded)
- **Structural Boundary**: User text is wrapped in explicit delimiters (`<<<USER_GOAL_INPUT>>>...<<<END_USER_GOAL_INPUT>>>`). Gemini's output is constrained by `responseMimeType: "application/json"` + OpenAPI `responseSchema` + strict backend **Zod** validation (`parsedIntentSchema`).
- **Untrusted Data Isolation**: Database descriptions are stripped of control sequences (`sanitizeUntrustedDataText`) before summarizing and cannot alter system permissions or tool selection.
- **Pre-Parse Threat Scanner**: `promptGuardService.js` detects prompt-override, secret-exfiltration, privilege-escalation, and payload-injection attempts, blocking them early and writing `HIGH`-severity `SecurityEvent` records.

## 3. Strict Allowlisted Tool Registry
- AI can only pick from the 13 registered tools in `backend/services/toolRegistry.js`.
- Every tool checks its own `requiredPermission`, validates arguments with Zod, executes parameterized Mongoose calls, and verifies database state afterwards.
- Any attempt to invoke an unregistered tool throws `DISALLOWED_TOOL` (403).

## 4. Cryptographically Bound Approval Gate
- Sensitive operations (`deleteReport` or explicit approval workflows) pause in `AWAITING_APPROVAL`.
- A SHA-256 `actionHash` binds the exact `proposedAction` and canonical sorted `proposedParams`.
- Approving verifies the hash matches AND re-evaluates RBAC permission before running. Parameter tampering triggers `APPROVAL_MISMATCH_BLOCKED` (`CRITICAL` security alert).

## 5. API & Database Hardening
- `helmet()` security headers, strict `CORS_ORIGINS` allowlist, `128kb` JSON body limit.
- `express-rate-limit` on `/api`, `/api/auth`, and `/api/agent`.
- Recursive stripping of `$` and `.` keys (`stripMongoOperators`), `mongoose.set('sanitizeFilter', true)`, and `escapeRegex()` for safe searches.
- CSV exports neutralize formula injection (`=`, `+`, `-`, `@`) via `escapeCsvCell()`.
- Frontend renders results exclusively via `ResultRegistry.jsx` (zero `dangerouslySetInnerHTML`, zero `eval`).
