/** 分区选择浮层里的一个选项 */
export interface SectionPickerOption<TValue> {
  /** 在分组内唯一的标识 */
  key: string
  /** 显示名称 */
  label: string
  /** 选中后回传给页面的值 */
  value: TValue
  /** 是否为当前位置 */
  current: boolean
  /** 当前位置的读屏语义：切换页面用 page，页内定位用 location，默认 page */
  currentKind?: 'page' | 'location'
}

/** 分区选择浮层里的一组选项 */
export interface SectionPickerGroup<TValue> {
  /** 分组标识 */
  key: string
  /** 分组标题，省略时不显示 */
  title?: string
  /** 组内选项 */
  options: SectionPickerOption<TValue>[]
}
