import { Response } from 'express';
import Errors, { HttpCode, Message } from '../libs/Error';
import { T } from '../libs/types/common';
import { ExtendedRequest } from '../libs/types/member';
import {
  OrderInquiry,
  OrderItemInput,
  OrderUpdateInput,
} from '../libs/types/order';
import { OrderStatus } from '../libs/enums/order.enum';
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

orderController.getMyOrders = async (
  req: ExtendedRequest,
  res: Response
) => {
  try {
    if (!req.member)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

    const rawPage = Number(req.query.page);
    const rawLimit = Number(req.query.limit);
    const requestedStatus = String(req.query.orderStatus);
    const inquiry: OrderInquiry = {
      page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
      limit:
        Number.isInteger(rawLimit) && rawLimit > 0
          ? Math.min(rawLimit, 50)
          : 12,
      orderStatus: Object.values(OrderStatus).includes(
        requestedStatus as OrderStatus
      )
        ? (requestedStatus as OrderStatus)
        : OrderStatus.PROCESS,
    };
    const result = await orderService.getMyOrders(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

orderController.updateOrder = async (
  req: ExtendedRequest,
  res: Response
) => {
  try {
    if (!req.member)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    const result = await orderService.updateOrder(
      req.member,
      req.body as OrderUpdateInput
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default orderController;
