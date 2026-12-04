# WebIntentOS · System Architecture

**WebIntentOS** (demonstrated through **IntentHub**) is an intent-native enterprise SaaS architecture that converts natural-language goals into deterministic, permission-checked, verified, and auditable backend workflows.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    U[User Objective in React UI] --> APIGW[Express API + Helmet + CORS + Rate Limiter]
    APIGW --> JWT[JWT Auth + Token Revocation Check]
    JWT --> PG[IntentGuard Prompt Containment]
    PG --> AI[Gemini AI Structured JSON Parser / Semantic Fallback]
    AI --> ZOD[Zod Schema Validator]
    ZOD --> CE[Clarification Engine]
    CE -- Missing Info --> ASK[Return Clarification Questions]
    CE -- Complete Entities --> WP[Workflow Planner]
    WP --> RBAC[Permission Engine - DB Role Matrix]
    RBAC -- Denied --> BLOCK[Block + Log SecurityEvent & ActionLog]
    RBAC -- Granted --> AG{Approval Gate Required?}
    AG -- Yes --> WAIT[Bind SHA-256 Action Hash & Wait for Approval]
    AG -- No --> EX[Workflow Executor]
    WAIT -- Approved & Hash Verified --> EX
    EX --> TR[Allowlisted Tool Registry]
    TR --> SVC[Scoped Mongoose Business Services]
    SVC --> VER[Post-Write State Verification]
    VER --> LOG[ActionLog + WorkflowStep Persistence]
    LOG --> REG[Validated React Component Registry]
```

---

## 2. Core Design Principles

1. **No Raw AI Execution**: Google Gemini is strictly restricted to producing structured JSON intents validated by Zod (`parsedIntentSchema`). It never generates database queries, shell commands, or executable JavaScript.
2. **Allowlisted Tool Registry**: Every action maps to a named backend tool in `backend/services/toolRegistry.js` with its own Zod parameter schema, required RBAC permission, handler, and state verifier.
3. **Database-Grounded Answers**: Product specs (`P101`–`P116`), payment failures (`TXN102`, etc.), and sales analytics are fetched exclusively from MongoDB.
4. **Validated UI Registry**: The React frontend renders results exclusively through `src/components/Dynamic/ResultRegistry.jsx`, preventing AI-generated XSS or arbitrary DOM injection.
5. **Idempotent Retry & Partial Recovery**: Each step executes with a deterministic `workflowId:stepId` idempotency key; failed steps preserve completed prior steps and allow safe recovery retries.
