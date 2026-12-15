export type MembershipPlanId = 'starter' | 'unlimited' | 'performance';

export interface MemberMembership {
  planId: MembershipPlanId;
  planName: string;
  price: number;
  currency: 'USD';
  status: 'ACTIVE';
  startedAt: Date;
  expiresAt: Date;
  paymentMethod: 'TEST';
  paymentReference: string;
}
