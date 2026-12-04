# WebIntentOS · REST API Documentation

Base URL (Local): `http://localhost:5000/api`

All protected endpoints require `Authorization: Bearer <JWT_TOKEN>`.

---

## 1. Health Check
- `GET /api/health` — Returns backend operational status, MongoDB connectivity, and server-side Gemini configuration status (never exposes secrets).

## 2. Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Registers a new account (always assigned least-privilege `VIEWER` role). |
| `POST` | `/api/auth/login` | Public | Authenticates user with bcrypt and issues signed JWT (`jti` tracked). |
| `POST` | `/api/auth/logout` | Bearer | Revokes current JWT `jti` on the `User` record and logs `AUTH_LOGOUT`. |
| `GET` | `/api/auth/me` | Bearer | Returns fresh DB profile and effective RBAC permission list. |

## 3. AI Agent Orchestration (`/api/agent`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/agent/interpret` | `workflows:execute_read` | Parses natural language into validated JSON intent + clarification status. |
| `POST` | `/api/agent/plan` | `workflows:execute_read` | Creates a persisted `Workflow` + `WorkflowStep[]` plan without executing it yet. |
| `POST` | `/api/agent/execute` | `workflows:execute_read` | Interprets/plans (or resumes `workflowId`), enforces RBAC & approval gates, executes tools, verifies DB state. |

## 4. Workflows & Approvals (`/api/workflows`, `/api/approvals`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/workflows` | `history:read_own` | Lists user-scoped workflows (or all workflows for `ADMIN`). |
| `GET` | `/api/workflows/:id` | `history:read_own` | Returns full workflow metadata and ordered `WorkflowStep` records. |
| `POST` | `/api/workflows/:id/retry` | `workflows:execute_read` | Safely retries failed recoverable steps with idempotency keys. |
| `POST` | `/api/approvals/:id/approve` | `workflows:execute_read` | Verifies cryptographic `actionHash`, re-checks RBAC, and executes pending workflow. |
| `POST` | `/api/approvals/:id/reject` | `workflows:execute_read` | Rejects pending workflow and logs `APPROVAL_REJECTED`. |

## 5. Product Intelligence (`/api/products`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | `products:read` | Searches and filters product catalog (`q`, `category`, `brand`, `sort`). |
| `GET` | `/api/products/:id` | `products:read` | Fetches single product details (`P101`, etc.). |
| `POST` | `/api/products` | `products:manage` | Creates a new product SKU (`ADMIN` only). |
| `POST` | `/api/products/compare` | `products:compare` | Compares 2–6 products and optionally saves comparison (`save: true`). |
| `GET` | `/api/products/comparisons` | `products:read` | Lists user-scoped saved comparisons. |
| `POST` | `/api/products/comparisons` | `comparisons:write` | Saves a verified comparison record with idempotency protection. |

## 6. Payment Investigation (`/api/payments`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payments` | `transactions:read` | Lists transactions with status/method/query filtering and volume summary. |
| `GET` | `/api/payments/investigations` | `transactions:read` | Lists user-scoped saved investigations. |
| `GET` | `/api/payments/:id` | `transactions:read` | Retrieves single transaction details (`TXN102`, etc.). |
| `POST` | `/api/payments/investigate` | `investigations:write` | Diagnoses payment status/failure and saves verified `Investigation`. |

## 7. Smart Reports (`/api/reports`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports` | `reports:read` | Lists accessible sales reports. |
| `POST` | `/api/reports/generate` | `reports:generate` | Aggregates transactions for a period and saves a verified `Report`. |
| `GET` | `/api/reports/:id/export` | `reports:export` | Exports report as formula-safe RFC-4180 CSV (`text/csv`). |
| `DELETE` | `/api/reports/:id` | `reports:delete` | Deletes specified report or `all` (`ADMIN` only). |

## 8. IntentGuard Security (`/api/security`)
| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/security/overview` | `history:read_own` | Returns metrics, defense posture, tool stats, risk alerts, and auth log. |
| `GET` | `/api/security/events` | `history:read_own` | Lists `SecurityEvent` records with severity/blocked filters. |
| `GET` | `/api/security/audit-logs` | `history:read_own` | Lists user-scoped `ActionLog` records (`ADMIN` sees all). |
| `GET` | `/api/security/users` | `users:manage` | Lists all accounts for RBAC management (`ADMIN` only). |
| `PATCH` | `/api/security/users/:id/role` | `users:manage` | Updates user role and increments `tokenVersion` (`ADMIN` only). |
