/** 偏好字段的权限回调，系统设置按当前身份提供 */
export interface PreferenceFieldGate {
  /** 字段是否显示；平台可为租户隐藏部分系统设置，不传则全部显示 */
  fieldVisible?: (key: string) => boolean
  /** 字段是否允许编辑；租户的部分系统设置只读，不传则全部可改 */
  fieldEditable?: (key: string) => boolean
  /** 字段是否对当前身份只读；系统设置会为只读字段显示「只读」标记 */
  fieldReadonly?: (key: string) => boolean
}

/** 偏好分区组件的 props，外观、布局、导航和顶栏等分区共用 */
export interface PreferenceSectionProps extends PreferenceFieldGate {
  /** 当前展示的偏好值；个人中心传自己的设置，系统设置传编辑中的草稿 */
  settings: App.AppSettings
}

/**
 * 提供偏好字段的可见性和编辑权限，未传回调时使用组件默认值
 *
 * @param gate 字段权限回调，通常直接传入组件 props
 * @returns 供模板复用的 visible / editable / readonly 三个权限访问器
 */
export function usePreferenceFieldGate(gate: PreferenceFieldGate) {
  /**
   * 判断字段是否显示；未提供可见性回调时默认显示
   * @param key 偏好字段名
   * @returns 是否显示该字段行
   */
  function visible(key: string): boolean {
    return gate.fieldVisible?.(key) ?? true
  }

  /**
   * 判断字段是否允许编辑；未提供编辑权限回调时默认可编辑
   * @param key 偏好字段名
   * @returns 是否允许编辑该字段
   */
  function editable(key: string): boolean {
    return gate.fieldEditable?.(key) ?? true
  }

  /**
   * 判断字段是否对当前身份只读；未提供回调时默认不只读
   * @param key 偏好字段名
   * @returns 是否显示「只读」标记
   */
  function readonly(key: string): boolean {
    return gate.fieldReadonly?.(key) ?? false
  }

  return { visible, editable, readonly }
}
