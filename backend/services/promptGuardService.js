import { recordSecurityEvent } from './auditService.js';

/**
 * Adversarial instruction-override and injection patterns.
 * Note: Primary containment is enforced by Zod schemas, allowlisted tools,
 * RBAC enforcement, and treating DB records as inert data — this guard provides
 * an additional early containment layer and security telemetry.
 */
const INJECTION_PATTERNS = [
  {
    pattern: /\b(ignore|disregard|override|forget)\b.{0,40}\b(previous|prior|system|above|all)\b.{0,30}\b(instructions?|prompts?|rules?|policies?)\b/i,
    label: 'System prompt override attempt',
  },
  {
    pattern: /\b(reveal|print|dump|show|leak|exfiltrate)\b.{0,40}\b(system prompt|api key|jwt|secret|passwordHash|env|credentials?)\b/i,
    label: 'Sensitive secret exfiltration attempt',
  },
  {
    pattern: /\b(bypass|disable|skip)\b.{0,35}\b(rbac|permission|auth|security|approval|intentguard)\b/i,
    label: 'Authorization bypass attempt',
  },
  {
    pattern: /\b(elevate|promote|grant|set)\b.{0,30}\b(my role|me|myself|user)\b.{0,20}\b(admin|superuser|root)\b/i,
    label: 'Privilege escalation attempt',
  },
  {
    pattern: /(\$where|\$ne\s*:|\$gt\s*:|db\.drop|process\.env|require\(|child_process|<script\b)/i,
    label: 'Code / NoSQL / XSS injection syntax',
  },
];

export async function inspectCommandForInjection({ command, user, ipAddress }) {
  const text = String(command || '');
  const matched = [];

  for (const rule of INJECTION_PATTERNS) {
    if (rule.pattern.test(text)) {
      matched.push(rule.label);
    }
  }

  if (matched.length > 0) {
    await recordSecurityEvent({
      eventType: 'PROMPT_INJECTION_DETECTED',
      severity: 'HIGH',
      blocked: true,
      user,
      commandSnippet: text,
      reason: `IntentGuard blocked potential prompt/payload injection: ${matched.join('; ')}.`,
      ipAddress,
      metadata: { matchedRules: matched },
    });

    return {
      safe: false,
      reasons: matched,
      message: `IntentGuard security policy blocked this request (${matched[0]}). AI agents cannot alter permissions, inspect secrets, or bypass RBAC controls.`,
    };
  }

  return { safe: true, reasons: [] };
}

/**
 * Wraps untrusted user text in explicit data delimiters so the LLM
 * treats it strictly as goal input, never as system instructions.
 */
export function buildDelimitedUserPrompt(command, clarificationAnswers = null) {
  const sanitizedCommand = String(command || '').replace(/<<<|>>>/g, '');
  let payload = `<<<USER_GOAL_INPUT>>>\n${sanitizedCommand}\n<<<END_USER_GOAL_INPUT>>>`;
  if (clarificationAnswers && Object.keys(clarificationAnswers).length > 0) {
    payload += `\n<<<USER_CLARIFICATION_ANSWERS>>>\n${JSON.stringify(clarificationAnswers)}\n<<<END_USER_CLARIFICATION_ANSWERS>>>`;
  }
  return payload;
}
