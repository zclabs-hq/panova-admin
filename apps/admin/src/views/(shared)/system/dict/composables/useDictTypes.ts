import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { SysDictResult, SysDictSearchParams } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { fetchDictPage } from '@panova/framework/service/api'
import { ref, watch } from 'vue'

interface UseDictTypesOptions {
  /** 字典目录表格的列布局身份 */
  tableKey: string
  /** 字典目录的列定义 */
  columns: MaybeRefOrGetter<DataTableColumn<SysDictResult>[]>
}

/**
 * 字典目录：全宽分页表格，同一时间只展开一个字典维护字典项
 *
 * @param options 表格身份与列定义
 * @returns 字典目录表格、搜索词与当前展开的字典
 */
export function useDictTypes(options: UseDictTypesOptions) {
  /** 搜索框正在输入的字典名称 */
  const keyword = ref('')

  /** 当前展开的字典，右侧字典项表格按它查询 */
  const selectedDict = ref<Nullable<SysDictResult>>(null)

  /** 字典目录的服务端分页表格 */
  const table = useServerDataTable<SysDictResult, SysDictSearchParams>({
    tableKey: options.tableKey,
    fetchPage: fetchDictPage,
    defaultSearchParams: () => ({ name: '' }),
    columns: options.columns,
    rowId: row => row.id,
    showIndex: false,
  })

  // 展开状态只跟随 selectedDict，保证同一时间只有一行展开，字典项表格也只查询这一个字典
  watch(selectedDict, (dict) => {
    table.expanded.value = dict
      ? { [dict.id]: true }
      : {}
  })

  // 翻页或搜索后展开的字典不在当前页时收起，避免字典项表格挂在看不到的行上
  watch(table.data, (rows) => {
    const id = selectedDict.value?.id

    if (id) {
      selectedDict.value = rows.find(row => row.id === id) ?? null
    }
  })

  /**
   * 展开或收起字典；再次点击已展开的字典时收起
   *
   * @param dict 用户点击的字典
   */
  function toggleDict(dict: SysDictResult) {
    selectedDict.value = selectedDict.value?.id === dict.id
      ? null
      : dict
  }

  /**
   * 展开指定字典，用于新增字典项前确保字典项表格已就绪
   *
   * @param dict 要展开的字典
   */
  function openDict(dict: SysDictResult) {
    selectedDict.value = dict
  }

  /** 清空展开状态，删除当前展开的字典时需要先调用这个 */
  function clearSelectedDict() {
    selectedDict.value = null
  }

  /** 按输入的名称重新查询并回到第一页 */
  async function search() {
    await table.updateSearchParams({
      name: keyword.value.trim(),
    })
  }

  return {
    table,
    keyword,
    selectedDict,
    loading: table.loading,
    refresh: table.refresh,
    search,
    toggleDict,
    openDict,
    clearSelectedDict,
  }
}
