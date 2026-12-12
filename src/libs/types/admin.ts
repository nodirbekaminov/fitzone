import { OrderStatus } from '../enums/order.enum';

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
