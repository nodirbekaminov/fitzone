import { T } from '../libs/types/common';
import { Request, Response } from 'express';
import Errors, { HttpCode, Message } from '../libs/Error';
import MemberService from '../models/Member.service';
import AuthService from '../models/Auth.service';
import { LoginInput, MemberInput } from '../libs/types/member';
import { AUTH_TIMER } from '../libs/config';

const memberService = new MemberService();
const authService = new AuthService();

const memberController: T = {
  goHome: (req: Request, res: Response) => {
    res.send('Home Page');
  },

  getLogin: (req: Request, res: Response) => {
    res.send('Login Page');
  },

  getSignup: (req: Request, res: Response) => {
    res.send('Signup Page');
  },

  signup: async (req: Request, res: Response) => {
    try {
      const input: MemberInput = req.body;
      const member = await memberService.signup(input);
      const accessToken = await authService.createToken(member);

      res.cookie('accessToken', accessToken, {
        maxAge: AUTH_TIMER * 3600 * 1000,
        httpOnly: false,
      });
      res.status(HttpCode.CREATED).json({ member, accessToken });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  login: async (req: Request, res: Response) => {
    try {
      const input: LoginInput = req.body;
      const member = await memberService.login(input);
      const accessToken = await authService.createToken(member);

      res.cookie('accessToken', accessToken, {
        maxAge: AUTH_TIMER * 3600 * 1000,
        httpOnly: false,
      });
      res.status(HttpCode.OK).json({ member, accessToken });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  verifyAuth: async (req: Request, res: Response) => {
    try {
      const token = req.cookies?.accessToken;
      if (!token)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const member = await authService.checkAuth(token);
      res.status(HttpCode.OK).json({ member });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default memberController;
