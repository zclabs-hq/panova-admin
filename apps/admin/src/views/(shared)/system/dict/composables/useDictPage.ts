import type { SysDictEntryResult, SysDictItemSearchParams, SysDictResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import type { DictFormValues } from '../shared/dict-form'
import type { DictItemFormValues } from '../shared/dict-item-form'
import { selectionColumn, useServerDataTable } from '@panova/framework/components/data-table'
import { useDeleteAction, useFormAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchDictById,
  fetchDictCreate,
  fetchDictDelete,
  fetchDictItemById,
  fetchDictItemCreate,
  fetchDictItemDelete,
  fetchDictItemPage,
  fetchDictItemUpdate,
  fetchDictUpdate,
} from '@panova/framework/service/api'
import { useDictStore } from '@panova/framework/stores/dict'
import { computed, toValue, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildDictCreateParams, buildDictUpdateParams } from '../shared/dict-form'
import {
  buildDictItemCreateParams,
  buildDictItemUpdateParams,
} from '../shared/dict-item-form'
import { createDictColumns, createDictItemColumns } from '../table/columns'
import { useDictTypes } from './useDictTypes'

interface UseDictPageOptions {
  /** 当前入口的字典目录表格身份，平台和工作区必须分别传入 */
  dictTableKey: string
  /** 当前入口的字典项表格身份，平台和工作区必须分别传入 */
  tableKey: string
  /** 是否允许修改内置字典，由入口根据当前身份决定 */
  canManageBuiltin: MaybeRefOrGetter<boolean>
}

/**
 * 字典页：字典目录全宽展示，展开一行后在行内维护该字典的字典项
 *
 * @param options 页面入口相关配置
 * @returns 字典目录、展开行内的字典项表格，以及两层的增删改操作
 */
export function useDictPage(options: UseDictPageOptions) {
  const { t } = useI18n()

  /** 字典变更后要刷新的共享字典缓存 */
  const dictStore = useDictStore()

  /** 启停状态字典，字典目录和字典项的状态徽标共用 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 字典目录的分页和展开状态 */
  const dictTypeList = useDictTypes({
    tableKey: options.dictTableKey,
    columns: computed(() => createDictColumns(t, statusDict)),
  })

  /** 当前身份能否修改内置字典 */
  const canManageBuiltin = computed(() => toValue(options.canManageBuiltin))

  /** 字典新增、编辑或删除后刷新字典目录和全局字典缓存 */
  async function syncAfterDictMutation() {
    await dictTypeList.refresh()
    void dictStore.refresh()
  }

  // 字典的新增/编辑抽屉，提交成功后刷新字典目录与全局缓存
  const dictForm = useFormAction<SysDictResult, DictFormValues>({
    create: value => fetchDictCreate(buildDictCreateParams(value)),
    update: (row, value) => fetchDictUpdate(buildDictUpdateParams(row, value)),
    onSuccess: syncAfterDictMutation,
  })

  /**
   * 编辑前重新读取字典详情，提交时带上最新版本号
   *
   * @param row 要编辑的字典
   */
  async function handleEditDict(row: SysDictResult) {
    await dictForm.handleOpenEditSheetAfterFetch(
      () => fetchDictById(row.id),
      detail => dictForm.handleOpenEditSheet(detail),
    )
  }

  // 字典删除动作，删掉展开中的字典时先收起，避免字典项表格继续用旧 dictId 查询
  const dictRemove = useDeleteAction<SysDictResult>({
    api: fetchDictDelete,
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.dict'),
      name: row?.name ?? '',
    }),
    onSuccess: async ({ row }) => {
      // 删除展开中的字典时先收起，字典项表格不再携带旧 dictId
      if (row && dictTypeList.selectedDict.value?.id === row.id) {
        dictTypeList.clearSelectedDict()
      }
      await syncAfterDictMutation()
    },
  })

  /** 选择列与字典项业务列 */
  const itemColumns = computed(() => [
    selectionColumn<SysDictEntryResult>(),
    ...createDictItemColumns(t, statusDict),
  ])

  /** 当前选中的字典类型 ID */
  const selectedDictId = computed(() => dictTypeList.selectedDict.value?.id ?? '')

  // 展开行内的字典项表格，按展开的字典分页，没有展开时不发起请求
  const itemsTable = useServerDataTable<SysDictEntryResult, SysDictItemSearchParams>({
    tableKey: options.tableKey,
    queryKey: computed(() => [options.tableKey, selectedDictId.value]),
    fetchPage: fetchDictItemPage,
    defaultSearchParams: () => ({ dictId: selectedDictId.value, status: '' }),
    columns: itemColumns,

    enabled: () => Boolean(selectedDictId.value),
  })

  // 切换字典时先替换查询条件，不主动刷新；新的 dictId 会改变查询键，由表格自动发起一次查询；
  // 清空选择时 enabled 会暂停查询，不会用空 dictId 拉取全部字典项
  watch(
    selectedDictId,
    () => {
      void itemsTable.reset({ refetch: false })
    },
    { immediate: true, flush: 'sync' },
  )

  // 字典项的新增/编辑抽屉，新增时从当前选中字典取 dictId
  const itemForm = useFormAction<SysDictEntryResult, DictItemFormValues>({
    create: (value) => {
      const dictId = selectedDictId.value

      return fetchDictItemCreate(buildDictItemCreateParams(dictId, value))
    },
    update: (row, value) => fetchDictItemUpdate(buildDictItemUpdateParams(row, value)),
    onSuccess: async () => {
      await itemsTable.refresh()
      void dictStore.refresh()
    },
  })

  /**
   * 编辑前重新读取字典项详情，提交时带上最新版本号
   *
   * @param row 要编辑的字典项
   */
  async function handleEditEntry(row: SysDictEntryResult) {
    await itemForm.handleOpenEditSheetAfterFetch(
      () => fetchDictItemById(row.id),
      detail => itemForm.handleOpenEditSheet(detail),
    )
  }

  // 字典项删除动作，支持单删与勾选批量删，删完清空勾选并刷新
  const itemRemove = useDeleteAction<SysDictEntryResult>({
    api: fetchDictItemDelete,
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.dictEntry'),
      name: row?.label ?? '',
    }),
    selectedMessage: count => t('common.batchDeleteConfirm', {
      count,
      target: t('common.entityBatch.dictEntries'),
    }),
    selectedIds: () => itemsTable.selectedIds.value,
    onSuccess: async () => {
      itemsTable.clearRowSelection()
      await itemsTable.refresh()
      void dictStore.refresh()
    },
  })

  /** 新增字典项前必须先展开一个字典，否则没有归属的 dictId */
  function handleOpenCreateEntrySheet() {
    if (!dictTypeList.selectedDict.value) {
      return
    }
    itemForm.handleOpenCreateSheet()
  }

  /**
   * 从字典目录行直接新增字典项：先展开该字典，新增后能立刻看到结果
   *
   * @param dict 新字典项所属的字典
   */
  function handleOpenCreateEntrySheetFor(dict: SysDictResult) {
    dictTypeList.openDict(dict)
    itemForm.handleOpenCreateSheet()
  }

  return {
    dictTypeList,
    statusDict,
    canManageBuiltin,
    dict: { form: dictForm, remove: dictRemove, handleEdit: handleEditDict },
    items: {
      table: itemsTable,
      form: itemForm,
      remove: itemRemove,
      dictId: selectedDictId,
      handleOpenCreateSheet: handleOpenCreateEntrySheet,
      handleOpenCreateSheetFor: handleOpenCreateEntrySheetFor,
      handleEdit: handleEditEntry,
    },
  }
}

export type UseDictPageReturn = ReturnType<typeof useDictPage>
export type DictFormActionCtx = UseDictPageReturn['dict']['form']
export type DictItemsCtx = UseDictPageReturn['items']
