import jwt from 'jsonwebtoken';
import { AUTH_TIMER } from '../libs/config';
import Errors, { HttpCode, Message } from '../libs/Error';
import { Member } from '../libs/types/member';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import MemberModel from '../schemas/Member.model';

class AuthService {
  private readonly secretToken: string;

  constructor() {
    const secret = process.env.SECRET_TOKEN;

    if (!secret) {
      throw new Error('SECRET_TOKEN is not defined in environment variables');
    }

    this.secretToken = secret;
  }

  public async createToken(payload: Member): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        const plainPayload =
          typeof (payload as any).toObject === 'function'
            ? (payload as any).toObject()
            : { ...payload };

        const { memberPassword, ...safePayload } = plainPayload;

        jwt.sign(
          safePayload,
          this.secretToken,
          { expiresIn: `${AUTH_TIMER}h` },
          (err, token) => {
            if (err || !token) {
              console.error('JWT Token Creation Error:', err);

              reject(
                new Errors(HttpCode.UNAUTHORIZED, Message.TOKEN_CREATION_FAILED)
              );

              return;
            }

            resolve(token);
          }
        );
      } catch (error) {
        console.error('JWT Token Creation Error:', error);

        reject(
          new Errors(HttpCode.UNAUTHORIZED, Message.TOKEN_CREATION_FAILED)
        );
      }
    });
  }

  public async checkAuth(token: string): Promise<Member> {
    try {
      const result = jwt.verify(token, this.secretToken) as Member;

      if (!/^[0-9a-f]{24}$/i.test(String(result._id)))
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      const member = await MemberModel.findOne({
        _id: result._id,
        memberType: { $in: [MemberType.USER, MemberType.ADMIN] },
        memberStatus: MemberStatus.ACTIVE,
      })
        .lean()
        .exec();
      if (!member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      return member;
    } catch (error) {
      console.error('JWT Verification Error:', error);

      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
  }
}

export default AuthService;
