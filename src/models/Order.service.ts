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
import { ProductStatus } from '../libs/enums/product.enum';
import ProductModel from '../schemas/Product.model';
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
    if (member.memberType !== MemberType.USER)
      throw new Errors(HttpCode.FORBIDDEN, Message.NOT_AUTHENTICATED);
    if (!Array.isArray(input) || !input.length)
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    const quantities = new Map<string, number>();
    for (const item of input) {
      if (
        !item ||
        !/^[0-9a-f]{24}$/i.test(String(item.productId)) ||
        !Number.isSafeInteger(item.itemQuantity) ||
        item.itemQuantity <= 0
      ) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      }
      const productId = String(item.productId).toLowerCase();
      const quantity = (quantities.get(productId) || 0) + item.itemQuantity;
      if (!Number.isSafeInteger(quantity))
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      quantities.set(productId, quantity);
    }

    const products = await ProductModel.find({
      _id: { $in: [...quantities.keys()].map(shapeIntoMongooseObjectId) },
      productStatus: ProductStatus.PROCESS,
    }).exec();
    const productsById = new Map(
      products.map((product) => [String(product._id), product])
    );
    for (const [id, quantity] of quantities) {
      const product = productsById.get(id);
      if (!product || quantity > product.productLeftCount)
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    const authoritativeItems: OrderItemInput[] = input.map((item) => {
      const product = productsById.get(String(item.productId).toLowerCase())!;
      const priceCents = Math.round(product.productPrice * 100);
      if (!Number.isSafeInteger(priceCents) || priceCents < 0)
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      return {
        productId: shapeIntoMongooseObjectId(String(product._id)),
        itemQuantity: item.itemQuantity,
        itemPrice: priceCents / 100,
      };
    });
    const memberId = shapeIntoMongooseObjectId(member._id);
    const subtotalCents = authoritativeItems.reduce(
      (total, item) => total + Math.round(item.itemPrice * 100) * item.itemQuantity,
      0
    );
    if (!Number.isSafeInteger(subtotalCents))
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    const deliveryCents = subtotalCents < 10000 ? 500 : 0;

    try {
      const order = await this.orderModel.create({
        orderTotal: (subtotalCents + deliveryCents) / 100,
        orderDelivery: deliveryCents / 100,
        memberId,
      });
      await this.recordOrderItems(order._id, authoritativeItems);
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
        { $sort: { updatedAt: -1, _id: -1 } },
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

    if (
      !input ||
      !/^[0-9a-f]{24}$/i.test(String(input.orderId)) ||
      !Object.values(OrderStatus).includes(input.orderStatus)
    ) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }

    const memberId = shapeIntoMongooseObjectId(member._id);
    const orderId = shapeIntoMongooseObjectId(input.orderId);
    const current = await this.orderModel
      .findOne({ memberId, _id: orderId })
      .exec();
    if (!current) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    if (current.orderStatus === input.orderStatus) return current;
    const canUpdate =
      (current.orderStatus === OrderStatus.PAUSE &&
        (input.orderStatus === OrderStatus.PROCESS ||
          input.orderStatus === OrderStatus.DELETE)) ||
      (current.orderStatus === OrderStatus.PROCESS &&
        input.orderStatus === OrderStatus.FINISH);
    if (!canUpdate) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    const result = await this.orderModel
      .findOneAndUpdate(
        { memberId, _id: orderId, orderStatus: current.orderStatus },
        { orderStatus: input.orderStatus },
        { new: true, runValidators: true }
      )
      .exec();

    if (!result) {
      const latest = await this.orderModel
        .findOne({ memberId, _id: orderId })
        .exec();
      if (latest?.orderStatus === input.orderStatus) return latest;
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }
    if (input.orderStatus === OrderStatus.PROCESS)
      await this.memberService.addUserPoint(member, 1);
    return result;
  }
}

export default OrderService;
