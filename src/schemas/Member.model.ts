import mongoose, { Schema } from 'mongoose';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';

const membershipSchema = new Schema(
  {
    planId: {
      type: String,
      enum: ['starter', 'unlimited', 'performance'],
      required: true,
    },
    planName: { type: String, required: true },
    price: { type: Number, required: true },
    currency: { type: String, enum: ['USD'], required: true },
    status: { type: String, enum: ['ACTIVE'], required: true },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    paymentMethod: { type: String, enum: ['TEST'], required: true },
    paymentReference: { type: String, required: true },
  },
  { _id: false }
);

// Schema First & Code First

const memberSchema = new Schema(
  {
    memberType: {
      type: String,
      enum: MemberType,
      default: MemberType.USER,
    },

    memberStatus: {
      type: String,
      enum: MemberStatus,
      default: MemberStatus.ACTIVE,
    },

    memberNick: {
      type: String,
      index: { unique: true, sparse: true },
      required: true,
    },

    memberPhone: {
      type: String,
      index: { unique: true, sparse: true },
      required: true,
    },

    memberPassword: {
      type: String,
      select: false,
      required: true,
    },

    memberAddress: {
      type: String,
    },

    memberDesc: {
      type: String,
    },

    memberImage: {
      type: String,
    },

    memberMembership: {
      type: membershipSchema,
      select: false,
      default: undefined,
    },

    memberPoints: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true } // updatedAt, createdAt
);

export default mongoose.model('Member', memberSchema);
