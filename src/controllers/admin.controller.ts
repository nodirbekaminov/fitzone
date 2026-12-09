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

adminController.processSignup = (req: Request, res: Response) => {
  try {
    console.log('processSignup');
    res.send('DONE');
  } catch (err) {
    console.log('Error, processSignup:', err);
  }
};

adminController.processLogin = (req: Request, res: Response) => {
  try {
    console.log('processLogin');
    res.send('DONE');
  } catch (err) {
    console.log('Error, processLogin:', err);
  }
};

export default adminController;
