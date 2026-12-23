// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 FileStorageFieldType */
export enum FILE_STORAGE_FIELD_TYPE {
  TEXT = 'TEXT',
  URL = 'URL',
  BOOLEAN = 'BOOLEAN',
}

/** FILE_STORAGE_FIELD_TYPE 的取值 */
export type FileStorageFieldType = `${FILE_STORAGE_FIELD_TYPE}`
