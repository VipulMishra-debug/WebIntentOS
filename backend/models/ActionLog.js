import mongoose from 'mongoose';

const actionLogSchema = new mongoose.Schema(
  {
    logId: {
      type: String,
      required: true,
      unique: true,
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
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      default: null,
      index: true,
    },
    workflowPublicId: {
      type: String,
      default: null,
    },
    toolName: {
      type: String,
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
    },
    parameters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    outcome: {
      type: String,
      enum: [
        'SUCCESS',
        'DENIED',
        'BLOCKED',
        'FAILED',
        'APPROVAL_REQUIRED',
        'VERIFICATION_FAILED',
      ],
      required: true,
      index: true,
    },
    permissionChecked: {
      type: Boolean,
      default: true,
    },
    verificationStatus: {
      type: String,
      default: 'NOT_APPLICABLE',
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    details: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

actionLogSchema.index({ userId: 1, createdAt: -1 });
actionLogSchema.index({ outcome: 1, createdAt: -1 });

const ActionLog = mongoose.model('ActionLog', actionLogSchema);
export default ActionLog;
