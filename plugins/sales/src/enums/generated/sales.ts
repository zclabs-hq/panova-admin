// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 SalesBillType，字典 sales_bill_type */
export enum SALES_BILL_TYPE {
  STANDARD = 'STANDARD',
  SAMPLE = 'SAMPLE',
  AFTER_SALE = 'AFTER_SALE',
}

/** SALES_BILL_TYPE 的取值 */
export type SalesBillType = `${SALES_BILL_TYPE}`

/** 同后端 SalesOrderStatus，字典 sales_order_status */
export enum SALES_ORDER_STATUS {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

/** SALES_ORDER_STATUS 的取值 */
export type SalesOrderStatus = `${SALES_ORDER_STATUS}`
