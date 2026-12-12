import { ObjectId } from 'mongoose';
import { shapeIntoMongooseObjectId } from '../libs/config';
import Errors, { HttpCode, Message } from '../libs/Error';
import {
  Order,
  OrderInquiry,
  OrderItemInput,
  OrderUpdateInput,
} from '../libs/types/order';
import { Member } from '../libs/types/member';
import { MemberType } from '../libs/enums/member.enum';
import { OrderStatus } from '../libs/enums/order.enum';
import OrderModel from '../schemas/Order.model';
import OrderItemModel from '../schemas/OrderItem.model';
import MemberService from './Member.service';

class OrderService {
  private readonly orderModel;
  private readonly orderItemModel;
  private readonly memberService;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.memberService = new MemberService();
  }

  public async createOrder(
    member: Member,
    input: OrderItemInput[]
  ): Promise<Order> {
    if (!input.length)
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    const memberId = shapeIntoMongooseObjectId(member._id);
    const subtotal = input.reduce(
      (total, item) => total + item.itemPrice * item.itemQuantity,
      0
    );
    const delivery = subtotal < 100 ? 5 : 0;

    try {
      const order = await this.orderModel.create({
        orderTotal: subtotal + delivery,
        orderDelivery: delivery,
        memberId,
      });
      await this.recordOrderItems(order._id, input);
      return order;
    } catch (err) {
      console.error('Error, model: createOrder', err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  private async recordOrderItems(
    orderId: ObjectId,
    input: OrderItemInput[]
  ): Promise<void> {
    await this.orderItemModel.insertMany(
      input.map((item) => ({
        ...item,
        orderId,
        productId: shapeIntoMongooseObjectId(item.productId),
      }))
    );
  }

  public async getMyOrders(
    member: Member,
    inquiry: OrderInquiry
  ): Promise<Order[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    return this.orderModel
      .aggregate([
        {
          $match: {
            memberId,
            orderStatus: inquiry.orderStatus,
          },
        },
        { $sort: { updatedAt: -1 } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        {
          $lookup: {
            from: 'orderItems',
            localField: '_id',
            foreignField: 'orderId',
            as: 'orderItems',
          },
        },
        {
          $lookup: {
            from: 'products',
            localField: 'orderItems.productId',
            foreignField: '_id',
            as: 'productData',
          },
        },
      ])
      .exec();
  }

  public async updateOrder(
    member: Member,
    input: OrderUpdateInput
  ): Promise<Order> {
    if (member.memberType !== MemberType.USER)
      throw new Errors(HttpCode.FORBIDDEN, Message.NOT_AUTHENTICATED);

    const memberId = shapeIntoMongooseObjectId(member._id);
    const orderId = shapeIntoMongooseObjectId(input.orderId);
    const result = await this.orderModel
      .findOneAndUpdate(
        { memberId, _id: orderId },
        { orderStatus: input.orderStatus },
        { new: true, runValidators: true }
      )
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
    if (input.orderStatus === OrderStatus.PROCESS)
      await this.memberService.addUserPoint(member, 1);
    return result;
  }
}

export default OrderService;
