/**
 * SLA Configuration Model
 *
 * Defines response and resolution time targets by priority.
 * SLA is measured in business hours (configurable per organization).
 */

import mongoose from 'mongoose';

const slaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      default: 'Default SLA',
    },
    description: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Business hours configuration
    businessHours: {
      enabled: { type: Boolean, default: true },
      timezone: { type: String, default: 'UTC' },
      weekdays: { type: [Number], default: [1, 2, 3, 4, 5] }, // 1=Mon, 7=Sun
      startHour: { type: Number, default: 9 }, // 9 AM
      endHour: { type: Number, default: 17 }, // 5 PM
      holidays: [{ type: Date }], // Array of holiday dates to exclude
    },
    // SLA targets by priority (in business hours)
    targets: {
      urgent: {
        responseHours: { type: Number, default: 1 },
        resolutionHours: { type: Number, default: 4 },
      },
      high: {
        responseHours: { type: Number, default: 4 },
        resolutionHours: { type: Number, default: 8 },
      },
      medium: {
        responseHours: { type: Number, default: 8 },
        resolutionHours: { type: Number, default: 24 },
      },
      low: {
        responseHours: { type: Number, default: 24 },
        resolutionHours: { type: Number, default: 72 },
      },
    },
    // Escalation rules
    escalation: {
      enabled: { type: Boolean, default: true },
      warningThreshold: { type: Number, default: 0.8 }, // Alert at 80% of SLA
      breachAlerts: { type: Boolean, default: true },
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure only one active SLA at a time
slaSchema.index({ isActive: 1 });

export default mongoose.model('SLA', slaSchema);