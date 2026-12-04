import mongoose from 'mongoose';

const securityEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
    },
    eventType: {
      type: String,
      enum: [
        'AUTH_LOGIN',
        'AUTH_FAILED',
        'AUTH_REGISTER',
        'AUTH_LOGOUT',
        'PERMISSION_DENIED',
        'PROMPT_INJECTION_DETECTED',
        'DISALLOWED_TOOL_BLOCKED',
        'PARAMETER_VALIDATION_FAILED',
        'APPROVAL_REQUESTED',
        'APPROVAL_GRANTED',
        'APPROVAL_REJECTED',
        'APPROVAL_MISMATCH_BLOCKED',
        'RATE_LIMIT_TRIGGERED',
        'WORKFLOW_FAILED',
      ],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      required: true,
      index: true,
    },
    blocked: {
      type: Boolean,
      default: false,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    userEmail: {
      type: String,
      default: null,
    },
    userRole: {
      type: String,
      default: null,
    },
    workflowPublicId: {
      type: String,
      default: null,
    },
    toolName: {
      type: String,
      default: null,
    },
    commandSnippet: {
      type: String,
      default: null,
    },
    reason: {
      type: String,
      required: true,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

securityEventSchema.index({ createdAt: -1, severity: 1 });

const SecurityEvent = mongoose.model('SecurityEvent', securityEventSchema);
export default SecurityEvent;
