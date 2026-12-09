import { Request, Response } from 'express';
import { T } from '../libs/types/common';
import MemberService from '../models/Member.service';

const memberService = new MemberService();
const adminController: T = {};

adminController.goHome = (req: Request, res: Response) => {
  try {
    console.log('goHome');
    res.render('home');
    // send | json | redirect | end | render
  } catch (err) {
    console.log('Error, goHome:', err);
    res.redirect('/admin');
  }
};

export default adminController;
