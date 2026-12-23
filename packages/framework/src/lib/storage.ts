import type { StorageKey, StorageKeyName, StorageValue } from '@panova/framework/constants/storage'

/**
 * 创建一个使用统一 StorageKey 的浏览器存储入口
 * @param browserStorage 延迟取得浏览器存储实例的函数，避免模块初始化访问受限环境
 */
function createStorageAccess(browserStorage: () => Storage) {
  return {
    /**
     * 读取并反序列化；缺失、损坏或浏览器不可用时返回 key 的默认值
     * @param key 包含类型与默认值的存储项描述
     */
    get<TKey extends StorageKeyName>(key: StorageKey<TKey>): StorageValue<TKey> {
      try {
        const raw = browserStorage().getItem(key.name)

        if (raw === null)
          return key.fallback

        // eslint-disable-next-line panova-source/no-type-assertion -- JSON.parse 返回 any，这里按存储项声明的类型返回、不校验结构，用断言把这一点写明；需要校验的值由各模块按 unknown 解析
        return JSON.parse(raw) as StorageValue<TKey>
      }
      catch {
        return key.fallback
      }
    },

    /**
     * 序列化后写入；浏览器拒绝存储时不阻断业务流程
     * @param key 包含类型与默认值的存储项描述
     * @param value 待序列化保存的类型化值
     */
    set<TKey extends StorageKeyName>(key: StorageKey<TKey>, value: StorageValue<TKey>): void {
      try {
        browserStorage().setItem(key.name, JSON.stringify(value))
      }
      catch {
        // 存储满、隐私模式等场景静默跳过
      }
    },

    /**
     * 删除一个或多个已维护 key
     * @param keys 需要删除的存储项描述，可同时传入多项
     */
    remove<TKey extends StorageKeyName>(...keys: StorageKey<TKey>[]): void {
      try {
        const target = browserStorage()

        keys.forEach(key => target.removeItem(key.name))
      }
      catch {
        // 浏览器禁用存储时不阻断业务流程
      }
    },
  }
}

/**
 * 浏览器存储统一入口
 * localStorage 和 sessionStorage 使用同一套受 StorageKeyName 限制的 key
 */
export const storage = Object.freeze({
  local: createStorageAccess(() => localStorage),
  session: createStorageAccess(() => sessionStorage),
})
