/** 当前设置组的取值来源，用于内容卡片的来源标签与「恢复继承」入口 */
export type SettingOverrideState = 'global' | 'inherited' | 'overridden'

/** 设置组来源状态的稳定取值 */
export const SETTING_OVERRIDE_STATE = {
  /** 正在编辑平台全局默认值 */
  GLOBAL: 'global',
  /** 租户视角下继承平台默认，本租户没有自己的覆盖值 */
  INHERITED: 'inherited',
  /** 本租户已保存过自己的覆盖值 */
  OVERRIDDEN: 'overridden',
} satisfies Record<string, SettingOverrideState>

/** 名单中的一行：地址或主机名加备注 */
export interface SettingAddressRow {
  address: string
  remark: Nullable<string>
}
