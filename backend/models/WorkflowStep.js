import mongoose from 'mongoose';

const workflowStepSchema = new mongoose.Schema(
  {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
      index: true,
    },
    workflowPublicId: {
      type: String,
      required: true,
      index: true,
    },
    stepId: {
      type: String,
      required: true,
    },
    order: {
      type: Number,
      required: true,
    },
    actionName: {
      type: String,
      required: true,
    },
    toolName: {
      type: String,
      default: null,
    },
    parameters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED', 'BLOCKED'],
      default: 'PENDING',
    },
    startTime: {
      type: Date,
      default: null,
    },
    completionTime: {
      type: Date,
      default: null,
    },
    result: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'NOT_APPLICABLE'],
      default: 'NOT_APPLICABLE',
    },
  },
  {
    timestamps: true,
  }
);

workflowStepSchema.index({ workflowId: 1, order: 1 });

const WorkflowStep = mongoose.model('WorkflowStep', workflowStepSchema);
export default WorkflowStep;
