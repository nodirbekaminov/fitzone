import { Response } from 'express';
import Errors, { HttpCode } from '../libs/Error';
import { T } from '../libs/types/common';
import { ExtendedRequest } from '../libs/types/member';
import { OrderItemInput } from '../libs/types/order';
import OrderService from '../models/Order.service';

const orderService = new OrderService();
const orderController: T = {};

orderController.createOrder = async (
  req: ExtendedRequest,
  res: Response
) => {
  try {
    if (!req.member) {
      res.status(HttpCode.UNAUTHORIZED).json(Errors.standard);
      return;
    }
    const input = req.body as OrderItemInput[];
    const result = await orderService.createOrder(req.member, input);
    res.status(HttpCode.CREATED).json({ result });
  } catch (err) {
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default orderController;
