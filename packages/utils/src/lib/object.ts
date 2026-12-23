import { toRaw } from 'vue'

/** 使用对象原型方法判断运行时对象类别 */
const objectTag = Object.prototype.toString

/**
 * 判断值是否为纯对象，不包含数组、null 和类实例
 * @param value 待判断是否为普通对象的未知输入
 */
export function isObject(value: unknown): value is Recordable {
  return value !== null && objectTag.call(value) === '[object Object]'
}

/**
 * 返回保留键类型的对象键数组
 * @param value 需要读取键列表的对象
 */
export function getKeys<T extends object>(value: T): (keyof T)[] {
  // eslint-disable-next-line panova-source/no-type-assertion -- Object.keys 的返回类型是 string[]，需要 keyof T 时统一调这里，断言只留这一处
  return Object.keys(value) as (keyof T)[]
}

/**
 * 为对象列表元素分配并延续稳定渲染键，避免可增删或可拖拽列表退回数组下标 key
 * 通过 `toRaw` 解包响应式代理，确保只读代理、普通对象和不可变拷贝后的新对象命中同一键
 *
 * @returns `keyOf` 获取稳定数字键，`carryKey` 在不可变替换元素时把旧键延续到新对象
 */
export function createInstanceKeyMap<T extends object>() {
  // 每个映射表独立的自增键序号
  let sequence = 0

  // 原始对象引用到稳定渲染键的弱引用映射，对象不再被引用时自动回收
  const keys = new WeakMap<object, number>()

  /**
   * 读取对象对应的稳定键；尚未登记时分配新键
   *
   * @param target 列表中的对象元素
   * @returns 递增唯一数字键
   */
  function keyOf(target: T): number {
    const raw = toRaw(target)

    const existing = keys.get(raw)

    if (existing !== undefined)
      return existing

    sequence += 1
    keys.set(raw, sequence)
    return sequence
  }

  /**
   * 不可变替换元素时把旧对象的键延续到新对象，避免编辑过程中输入框焦点丢失或整行重建
   *
   * @param previous 替换前的对象引用
   * @param next 替换后的新对象引用
   * @returns 传入的新对象本身，便于直接在 map 中返回
   */
  function carryKey(previous: T, next: T): T {
    keys.set(toRaw(next), keyOf(previous))
    return next
  }

  return { keyOf, carryKey }
}
