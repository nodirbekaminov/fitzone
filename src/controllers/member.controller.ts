import { T } from '../libs/types/common';
import { Request, Response } from 'express';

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
};

export default memberController;
