import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import { OrderStatus } from '../libs/enums/order.enum';
import { ProductStatus } from '../libs/enums/product.enum';
import MemberModel from '../schemas/Member.model';
import OrderModel from '../schemas/Order.model';
import ProductModel from '../schemas/Product.model';

export interface OrderStatusBreakdownItem {
  status: OrderStatus.PAUSE | OrderStatus.PROCESS | OrderStatus.FINISH;
  label: string;
  count: number;
  percent: number;
}

export interface AdminDashboardStats {
  totalMembers: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenue: number;
  orderStatusBreakdown: OrderStatusBreakdownItem[];
}

class AdminService {
  public async getDashboardStats(): Promise<AdminDashboardStats> {
    const [
      totalMembers,
      totalProducts,
      totalOrders,
      revenueResult,
      orderStatusCounts,
    ] = await Promise.all([
      MemberModel.countDocuments({
        memberType: MemberType.USER,
        memberStatus: { $ne: MemberStatus.DELETE },
      }).exec(),
      ProductModel.countDocuments({
        productStatus: { $ne: ProductStatus.DELETE },
      }).exec(),
      OrderModel.countDocuments({
        orderStatus: { $ne: OrderStatus.DELETE },
      }).exec(),
      OrderModel.aggregate([
        { $match: { orderStatus: OrderStatus.FINISH } },
        { $group: { _id: null, totalRevenue: { $sum: '$orderTotal' } } },
      ]).exec(),
      OrderModel.aggregate([
        { $match: { orderStatus: { $ne: OrderStatus.DELETE } } },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]).exec(),
    ]);

    const countByStatus = new Map<string, number>(
      orderStatusCounts.map((entry) => [entry._id, entry.count])
    );
    const statuses: Array<{
      status: OrderStatus.PAUSE | OrderStatus.PROCESS | OrderStatus.FINISH;
      label: string;
    }> = [
      { status: OrderStatus.PAUSE, label: 'Paused' },
      { status: OrderStatus.PROCESS, label: 'Processing' },
      { status: OrderStatus.FINISH, label: 'Finished' },
    ];
    const maxCount = Math.max(
      0,
      ...statuses.map(({ status }) => countByStatus.get(status) ?? 0)
    );

    return {
      totalMembers,
      totalProducts,
      totalOrders,
      totalRevenue: revenueResult[0]?.totalRevenue ?? 0,
      orderStatusBreakdown: statuses.map(({ status, label }) => {
        const count = countByStatus.get(status) ?? 0;
        return {
          status,
          label,
          count,
          percent: maxCount === 0 ? 0 : Math.round((count / maxCount) * 100),
        };
      }),
    };
  }
}

export default AdminService;
