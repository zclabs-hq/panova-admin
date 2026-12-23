import type { DictOption } from '@panova/framework/service/api'
import { fetchDictItemAll } from '@panova/framework/service/api'
import { defineStore } from 'pinia'
import { ref } from 'vue'

// 缓存全站字典项，按字典编码存取

/** 全局字典缓存，按当前身份加载并供控件复用 */
export const useDictStore = defineStore('dict', () => {
  /** 按字典编码保存已经加载的字典项 */
  const dictMap = ref<Record<string, DictOption[]>>({})

  /** 加载所有启用的字典项并保存 */
  async function refresh(): Promise<void> {
    const res = await fetchDictItemAll()

    replace(res ?? {})
  }

  /**
   * 用调用方已经取回的字典选项替换缓存
   * 身份代次由调用方在写入前核对，此处只负责更新字典缓存
   *
   * @param options 按字典编码分组的选项
   */
  function replace(options: Record<string, DictOption[]>) {
    dictMap.value = options
  }

  /**
   * 根据字典编码读取字典项；找不到时返回空数组
   *
   * @param code 要读取的字典编码
   * @returns 该字典的选项；找不到时返回空数组
   */
  function getByCode(code: string): DictOption[] {
    return dictMap.value[code] ?? []
  }

  /** 清空缓存 */
  function reset() {
    dictMap.value = {}
  }

  return {
    dictMap,
    refresh,
    replace,
    getByCode,
    reset,
  }
})
