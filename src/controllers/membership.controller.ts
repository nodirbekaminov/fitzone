import { Response } from 'express';
import { T } from '../libs/types/common';
import Errors, { HttpCode, Message } from '../libs/Error';
import { ExtendedRequest } from '../libs/types/member';
import MembershipService from '../models/Membership.service';

const membershipService = new MembershipService();

const membershipController: T = {
  getMembership: async (req: ExtendedRequest, res: Response) => {
    try {
      if (!req.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      const membership = await membershipService.getMembership(req.member);
      res.status(HttpCode.OK).json({ membership });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  activateTestMembership: async (req: ExtendedRequest, res: Response) => {
    try {
      if (!req.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
      const membership = await membershipService.activateTestMembership(
        req.member,
        req.body?.planId
      );
      res.status(HttpCode.OK).json({ membership });
    } catch (err) {
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default membershipController;
