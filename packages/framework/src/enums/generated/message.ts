// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 MessageChannelFieldType */
export enum MESSAGE_CHANNEL_FIELD_TYPE {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  BOOLEAN = 'BOOLEAN',
  SELECT = 'SELECT',
}

/** MESSAGE_CHANNEL_FIELD_TYPE 的取值 */
export type MessageChannelFieldType = `${MESSAGE_CHANNEL_FIELD_TYPE}`
