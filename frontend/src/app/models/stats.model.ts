export interface StatsPeriod {
  from: string;
  to: string;
}

export interface StatsProductRow {
  product_id: number | null;
  product_name: string;
  qty: number;
  revenue: string;
}

export interface AdminStatsBlock {
  orders_count: number;
  orders_completed: number;
  orders_cancelled: number;
  revenue_total: string;
  average_order_value: string;
  items_sold: number;
  table_orders: number;
  fulfillment: { delivery: number; pickup: number };
  sales_by_day: Array<{ date: string; count: number; total: string }>;
  top_products: StatsProductRow[];
  status_breakdown: Array<{ status: string; count: number }>;
  orders_by_table: Array<{ table_number: number; count: number; total: string }>;
}

export interface CustomerStatsBlock {
  orders_count: number;
  orders_completed: number;
  total_spent: string;
  average_order_value: string;
  top_products: StatsProductRow[];
  last_order: {
    number: string;
    total: string;
    status: string;
    created_at?: string | null;
  } | null;
}

export interface RiderStatsBlock {
  scope: string;
  note: string;
  deliveries_completed: number;
  deliveries_out_for_delivery: number;
  deliveries_ready: number;
  pizzas_delivered: number;
  tips_total: string | null;
  km_total: number | null;
  personal_available: boolean;
}

export interface PizzaioloStatsBlock {
  orders_fulfilled: number;
  orders_preparing: number;
  pizzas_prepared: number;
  top_pizzas: StatsProductRow[];
  ingredients_used: Array<{ name: string; times: number; qty: number }>;
}

export interface RoleStatsPayload {
  role: string;
  period: StatsPeriod;
  admin?: AdminStatsBlock;
  customer?: CustomerStatsBlock;
  rider?: RiderStatsBlock;
  pizzaiolo?: PizzaioloStatsBlock;
}
