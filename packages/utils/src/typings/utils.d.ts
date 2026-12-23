/** 将对象的部分属性改为可选 */
declare type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

/** 允许值为 `null`，常用于表单初始值和后端允许为空的字段 */
declare type Nullable<T> = T | null

/** 允许值为 `null` 或 `undefined`，对应 JS「nullish」语义（`??` / `?.`）；常用于可缺省的入参与读取结果 */
declare type Nullish<T> = T | null | undefined

/** 通用字符串键记录，默认值类型为 `unknown` */
declare type Recordable<T = unknown> = Record<string, T>
