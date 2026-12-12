import { T } from '../libs/types/common';
import { NextFunction, Request, Response } from 'express';
import Errors, { HttpCode, Message } from '../libs/Error';
import MemberService from '../models/Member.service';
import AuthService from '../models/Auth.service';
import {
  ExtendedRequest,
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from '../libs/types/member';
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

  logout: (req: ExtendedRequest, res: Response) => {
    try {
      res.clearCookie('accessToken');
      res.status(HttpCode.OK).json({ logout: true });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  getMemberDetail: async (req: ExtendedRequest, res: Response) => {
    try {
      if (!req.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      const result = await memberService.getMemberDetail(req.member as Member);
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  updateMember: async (req: ExtendedRequest, res: Response) => {
    try {
      if (!req.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const input: MemberUpdateInput = req.body;
      delete input.memberImage;
      if (req.file) input.memberImage = req.file.path.replace(/\\/g, '/');

      const result = await memberService.updateMember(req.member, input);
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  getTopUsers: async (req: Request, res: Response) => {
    try {
      const result = await memberService.getTopUsers();
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  getAdmin: async (req: Request, res: Response) => {
    try {
      const result = await memberService.getAdmin();
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  verifyAuth: async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const token = req.cookies?.accessToken;
      if (token) req.member = await authService.checkAuth(token);
      if (!req.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      next();
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  retrieveAuth: async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const token = req.cookies?.accessToken;
      if (token) req.member = await authService.checkAuth(token);
      next();
    } catch {
      next();
    }
  },
};

export default memberController;
