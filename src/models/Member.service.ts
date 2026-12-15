import { shapeIntoMongooseObjectId } from '../libs/config';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import Errors, { HttpCode, Message } from '../libs/Error';
import {
  LoginInput,
  Member,
  MemberInput,
  MembersResult,
  MemberUpdateInput,
} from '../libs/types/member';
import MemberModel from '../schemas/Member.model';
import * as bcrypt from 'bcryptjs';

class MemberService {
  private readonly memberModel;

  constructor() {
    this.memberModel = MemberModel;
  }

  /* SPA */

  public async signup(input: MemberInput): Promise<Member> {
    const userInput: MemberInput = {
      memberNick: input.memberNick,
      memberPhone: input.memberPhone,
      memberPassword: input.memberPassword,
      memberAddress: input.memberAddress,
      memberDesc: input.memberDesc,
      memberImage: input.memberImage,
      memberPoints: input.memberPoints,
      memberType: MemberType.USER,
      memberStatus: MemberStatus.ACTIVE,
    };
    const salt = await bcrypt.genSalt();
    userInput.memberPassword = await bcrypt.hash(
      userInput.memberPassword,
      salt
    );

    try {
      const result = await this.memberModel.create(userInput);
      result.memberPassword = '';
      return result.toJSON();
    } catch (err) {
      console.error('Error, model: signup', err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
    }
  }

  public async login(input: LoginInput): Promise<Member> {
    const member = await this.memberModel
      .findOne({
        memberNick: input.memberNick,
        memberType: MemberType.USER,
        memberStatus: { $ne: MemberStatus.DELETE },
      })
      .select('+memberPassword')
      .exec();

    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    if (member.memberStatus === MemberStatus.BLOCK)
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword ?? ''
    );
    if (!isMatch)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

    return (await this.memberModel.findById(member._id).exec()) as Member;
  }

  public async getMemberDetail(member: Member): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOne({
        _id: memberId,
        memberStatus: MemberStatus.ACTIVE,
      })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  public async updateMember(
    member: Member,
    input: MemberUpdateInput
  ): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const updates: Partial<MemberUpdateInput> = {};

    if (input.memberNick !== undefined) updates.memberNick = input.memberNick;
    if (input.memberPhone !== undefined)
      updates.memberPhone = input.memberPhone;
    if (input.memberAddress !== undefined)
      updates.memberAddress = input.memberAddress;
    if (input.memberDesc !== undefined) updates.memberDesc = input.memberDesc;
    if (input.memberImage !== undefined)
      updates.memberImage = input.memberImage;
    if (input.memberPassword) {
      const salt = await bcrypt.genSalt();
      updates.memberPassword = await bcrypt.hash(input.memberPassword, salt);
    }

    const result = await this.memberModel
      .findOneAndUpdate({ _id: memberId }, updates, {
        new: true,
        runValidators: true,
      })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }

  /*  SSR */

  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .findOne({
        memberType: MemberType.ADMIN,
      })
      .exec();
    console.log('exist:', exist);
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);
    try {
      const result = await this.memberModel.create(input);
      result.memberPassword = '';

      if (!result) {
        throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
      }

      return result;
    } catch (err) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async processLogin(input: LoginInput): Promise<Member> {
    const member = await this.memberModel
      .findOne(
        {
          memberNick: input.memberNick,
          memberType: MemberType.ADMIN,
          memberStatus: MemberStatus.ACTIVE,
        },
        { memberNick: 1, memberPassword: 1 }
      )
      .select('+memberPassword')
      .exec();

    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword ?? ''
    );
    console.log('isMatch:', isMatch);

    if (!isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    }

    return await this.memberModel.findById(member._id).exec();
  }

  public async getUsers(): Promise<MembersResult> {
    const result = await this.memberModel
      .find({ memberType: MemberType.USER })
      .sort({ createdAt: -1 })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const nonDeletedUsers = result.filter(
      (user) => user.memberStatus !== MemberStatus.DELETE
    );
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    return {
      users: result,
      stats: {
        totalMembers: nonDeletedUsers.length,
        activeMembers: nonDeletedUsers.filter(
          (user) => user.memberStatus === MemberStatus.ACTIVE
        ).length,
        inactiveMembers: nonDeletedUsers.filter(
          (user) => user.memberStatus !== MemberStatus.ACTIVE
        ).length,
        newThisMonth: nonDeletedUsers.filter(
          (user) => user.createdAt >= startOfMonth
        ).length,
      },
    };
  }

  public async updateChosenUser(input: MemberUpdateInput): Promise<Member> {
    input._id = shapeIntoMongooseObjectId(input._id);

    const result = await this.memberModel
      .findByIdAndUpdate({ _id: input._id }, input, { new: true })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }
  public async getTopUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({
        memberType: MemberType.USER,
        memberStatus: MemberStatus.ACTIVE,
        memberPoints: { $gte: 1 },
      })
      .sort({ memberPoints: -1 })
      .limit(4)
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  public async getAdmin(): Promise<Member> {
    const result = await this.memberModel
      .findOne({
        memberType: MemberType.ADMIN,
        memberStatus: MemberStatus.ACTIVE,
      })
      .lean()
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  public async addUserPoint(member: Member, point: number): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOneAndUpdate(
        {
          _id: memberId,
          memberType: MemberType.USER,
          memberStatus: MemberStatus.ACTIVE,
        },
        { $inc: { memberPoints: point } },
        { new: true }
      )
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    return result;
  }

  public async updateAdminProfile(
    member: Member,
    input: { memberPhone: string; memberImage?: string }
  ): Promise<Member> {
    const memberPhone = input.memberPhone.trim();
    if (!memberPhone)
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    const updates: { memberPhone: string; memberImage?: string } = {
      memberPhone,
    };
    if (input.memberImage) updates.memberImage = input.memberImage;

    try {
      const result = await this.memberModel
        .findOneAndUpdate(
          { _id: member._id, memberType: MemberType.ADMIN },
          { $set: updates },
          { new: true, runValidators: true }
        )
        .exec();

      if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

      return result;
    } catch (err: any) {
      if (err instanceof Errors) throw err;
      if (err?.code === 11000)
        throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
      throw err;
    }
  }
}

export default MemberService;
