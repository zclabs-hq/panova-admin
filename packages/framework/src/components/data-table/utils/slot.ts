import type { Slots } from 'vue'

/**
 * 返回指定前缀的插槽名，并保留前缀类型
 * @param slots 当前组件实际提供的插槽集合
 * @param prefix 要查找的插槽名前缀
 */
export function getSlotNamesByPrefix<TPrefix extends string>(
  slots: Slots,
  prefix: TPrefix,
): `${TPrefix}${string}`[] {
  return Object.keys(slots).filter((name): name is `${TPrefix}${string}` => name.startsWith(prefix))
}
