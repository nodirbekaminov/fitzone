import { NextFunction, Request, Response } from 'express';
import { T } from '../libs/types/common';
import MemberService from '../models/Member.service';
import { AdminRequest, LoginInput, MemberInput } from '../libs/types/member';
import { MemberType } from '../libs/enums/member.enum';
import Errors, { HttpCode, Message } from '../libs/Error';
import AdminService from '../models/Admin.service';

const memberService = new MemberService();
const adminService = new AdminService();
const adminController: T = {};

adminController.goHome = async (req: Request, res: Response) => {
  try {
    console.log('goHome');
    const stats = await adminService.getDashboardStats();
    res.render('home', { stats });
    // send | json | redirect | end | render
  } catch (err) {
    console.log('Error, goHome:', err);
    res.status(HttpCode.INTERNAL_SERVER_ERROR).render('home', {
      stats: null,
      statsError: true,
    });
  }
};

adminController.getSignup = (req: Request, res: Response) => {
  try {
    console.log('getSignup');
    res.render('signup');
  } catch (err) {
    console.log('Error, getSignup:', err);
    res.redirect('/admin');
  }
};

adminController.getLogin = (req: Request, res: Response) => {
  try {
    console.log('getLogin');
    res.render('login');
  } catch (err) {
    console.log('Error, getLogin:', err);
    res.redirect('/admin');
  }
};

adminController.processSignup = async (req: AdminRequest, res: Response) => {
  try {
    console.log('processSignup');
    const file = req.file;
    if (!file)
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);

    const newMember: MemberInput = req.body;
    newMember.memberImage = file?.path.replace(/\\/g, '/');
    newMember.memberType = MemberType.ADMIN;

    const memberService = new MemberService();
    const result = await memberService.processSignup(newMember);
    // TODO: SESSIONS AUTHENTICATION

    req.session.member = result;
    req.session.save(function () {
      res.redirect('/admin/product/all');
    });
  } catch (err) {
    console.log('Error, processSignup:', err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.send(
      `<script> alert("${message}"); window.location.replace('/admin/login') </script>`
    );
  }
};

adminController.processLogin = async (req: AdminRequest, res: Response) => {
  try {
    console.log('processLogin');
    console.log('body:', req.body);
    const input: LoginInput = req.body;

    const memberService = new MemberService();
    const result = await memberService.processLogin(input);

    // TODO: SESSIONS AUTHENTICATION
    req.session.member = result;
    req.session.save(function () {
      res.redirect('/admin/product/all');
    });
  } catch (err) {
    console.log('Error, processLogin:', err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    res.send(
      `<script> alert("${message}"); window.location.replace('/admin/login') </script>`
    );
  }
};

adminController.logout = async (req: AdminRequest, res: Response) => {
  try {
    console.log('logout');
    req.session.destroy(function () {
      res.redirect('/admin');
    });
  } catch (err) {
    console.log('Error, logout:', err);
    res.redirect('/admin');
  }
};

adminController.getUsers = async (req: Request, res: Response) => {
  try {
    console.log('getUsers');
    const result = await memberService.getUsers();
    console.log('result:', result);
    res.render('users', { users: result });
  } catch (err) {
    console.log('Error, getUsers :', err);
  }
};

adminController.updateChosenUser = async (req: Request, res: Response) => {
  try {
    console.log('updateChosenUser');
    const result = await memberService.updateChosenUser(req.body);
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log('Error, updateChosenUser:', err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

adminController.checkAuthSession = async (req: AdminRequest, res: Response) => {
  try {
    console.log('checkAuthSession');
    if (req.session?.member)
      res.send(
        `<script> alert ('Hi, ${req.session.member.memberNick}')</script>`
      );
    else res.send(`<script> alert ("${Message.NOT_AUTHENTICATED}")</script>`);
  } catch (err) {
    console.log('Error, checkAuthSession:', err);
    res.send(err);
  }
};

adminController.verifyRestaurant = (
  req: AdminRequest,
  res: Response,
  next: NextFunction
) => {
  if (req.session?.member?.memberType === MemberType.ADMIN) {
    req.member = req.session.member;
    next();
  } else {
    const message = Message.NOT_AUTHENTICATED;
    res.send(
      `<script> alert ("${message}"); window.location.replace('/admin/login'); </script>`
    );
  }
};

export default adminController;
