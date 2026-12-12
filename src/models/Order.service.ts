import { ObjectId } from 'mongoose';
import { shapeIntoMongooseObjectId } from '../libs/config';
import Errors, { HttpCode, Message } from '../libs/Error';
import { Order, OrderItemInput } from '../libs/types/order';
import { Member } from '../libs/types/member';
import OrderModel from '../schemas/Order.model';
import OrderItemModel from '../schemas/OrderItem.model';

class OrderService {
  private readonly orderModel;
  private readonly orderItemModel;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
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
}

export default OrderService;
