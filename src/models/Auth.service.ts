import jwt from 'jsonwebtoken';
import { AUTH_TIMER } from '../libs/config';
import Errors, { HttpCode, Message } from '../libs/Error';
import { Member } from '../libs/types/member';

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

      return result;
    } catch (error) {
      console.error('JWT Verification Error:', error);

      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
  }
}

export default AuthService;
