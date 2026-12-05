/**
 * Idempotency key model for preventing duplicate ticket submissions.
 *
 * Each key is scoped to a customer and has:
 * - A unique key string
 * - The payload hash of the original request
 * - The resulting ticket ID
 * - Expiration (to prevent memory leaks)
 */

import mongoose from 'mongoose';

const idempotencySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: String,
      required: true,
      index: true,
    },
    payloadHash: {
      type: String,
      required: true,
      index: true,
    },
    ticketId: {
      type: String,
      required: true,
      ref: 'Ticket',
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 60 * 24, // 24 hours TTL
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to prevent same key being reused with different payload
idempotencySchema.index({ key: 1, customerId: 1, payloadHash: 1 }, { unique: true });

export default mongoose.model('IdempotencyKey', idempotencySchema);