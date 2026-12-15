import { randomBytes } from 'crypto';
import { shapeIntoMongooseObjectId } from '../libs/config';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import Errors, { HttpCode, Message } from '../libs/Error';
import { Member } from '../libs/types/member';
import {
  MemberMembership,
  MembershipPlanId,
} from '../libs/types/membership';
import MemberModel from '../schemas/Member.model';

const PLANS = {
  starter: { planName: 'Starter', price: 29 },
  unlimited: { planName: 'Unlimited', price: 49 },
  performance: { planName: 'Performance', price: 79 },
} as const;

class MembershipService {
  public async getMembership(member: Member): Promise<MemberMembership | null> {
    const result = await MemberModel.findOne({
      _id: shapeIntoMongooseObjectId(member._id),
      memberType: MemberType.USER,
      memberStatus: MemberStatus.ACTIVE,
    })
      .select('+memberMembership')
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const membership = result.memberMembership as MemberMembership | undefined;
    return membership?.status === 'ACTIVE' &&
      new Date(membership.expiresAt).getTime() > Date.now()
      ? membership
      : null;
  }

  public async activateTestMembership(
    member: Member,
    planId: unknown
  ): Promise<MemberMembership> {
    if (
      typeof planId !== 'string' ||
      !Object.prototype.hasOwnProperty.call(PLANS, planId)
    )
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    const id = planId as MembershipPlanId;
    const filter = {
      _id: shapeIntoMongooseObjectId(member._id),
      memberType: MemberType.USER,
      memberStatus: MemberStatus.ACTIVE,
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await MemberModel.findOne(filter)
        .select('+memberMembership')
        .exec();
      if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
      const current = result.memberMembership as MemberMembership | undefined;
      const now = new Date();
      if (
        current?.planId === id &&
        current.status === 'ACTIVE' &&
        new Date(current.expiresAt).getTime() > now.getTime()
      ) {
        return current;
      }

      const membership: MemberMembership = {
        planId: id,
        ...PLANS[id],
        currency: 'USD',
        status: 'ACTIVE',
        startedAt: now,
        expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        paymentMethod: 'TEST',
        paymentReference: `test_${randomBytes(16).toString('hex')}`,
      };
      // Compare the previous reference so simultaneous clicks cannot extend a plan twice.
      const previous = current
        ? { 'memberMembership.paymentReference': current.paymentReference }
        : {
            $or: [
              { memberMembership: { $exists: false } },
              { memberMembership: null },
            ],
          };
      const updated = await MemberModel.findOneAndUpdate(
        { ...filter, ...previous },
        { $set: { memberMembership: membership } },
        { new: true, runValidators: true }
      )
        .select('+memberMembership')
        .exec();
      if (updated?.memberMembership)
        return updated.memberMembership as MemberMembership;
    }
    throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
  }
}

export default MembershipService;
