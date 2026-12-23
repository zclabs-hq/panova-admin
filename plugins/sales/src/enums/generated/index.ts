// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

export * from './sales'

/** 绑定枚举的字典编码 */
export const ENUM_DICT_CODES: Readonly<{
  SALES_BILL_TYPE: string
  SALES_ORDER_STATUS: string
}> = Object.freeze({
  SALES_BILL_TYPE: 'sales_bill_type',
  SALES_ORDER_STATUS: 'sales_order_status',
})
