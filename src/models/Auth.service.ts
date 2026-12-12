import jwt from 'jsonwebtoken';
import { AUTH_TIMER } from '../libs/config';
import Errors, { HttpCode, Message } from '../libs/Error';
import { Member } from '../libs/types/member';

class AuthService {
  private readonly secretToken: string;

  constructor() {
    this.secretToken = String(process.env.SECRET_TOKEN);
  }

  public async createToken(payload: Member): Promise<string> {
    return new Promise((resolve, reject) => {
      jwt.sign(
        payload,
        this.secretToken,
        { expiresIn: `${AUTH_TIMER}h` },
        (err, token) => {
          if (err || !token) {
            reject(
              new Errors(HttpCode.UNAUTHORIZED, Message.TOKEN_CREATION_FAILED)
            );
            return;
          }
          resolve(token);
        }
      );
    });
  }

  public async checkAuth(token: string): Promise<Member> {
    const result = jwt.verify(token, this.secretToken) as Member;
    return result;
  }
}

export default AuthService;
