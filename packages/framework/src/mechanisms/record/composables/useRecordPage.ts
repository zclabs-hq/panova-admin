import type { ComputedRef, Ref, ShallowRef } from 'vue'
import type { RecordDefinition } from '../definition'
import type { RecordFormApi } from './useRecordForm'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RECORD_NEW_ID } from '../definition'
import { useRecordForm } from './useRecordForm'

/** 记录页的状态与方法 */
export interface RecordPage<TDetail, TForm> {
  /** 路由参数中的记录 ID，新建时为 `new` */
  id: string
  /** 是否新建 */
  isNew: boolean
  /** 读到的详情；新建或尚未读到时为 null */
  detail: ShallowRef<Nullable<TDetail>>
  /** 详情读取中 */
  loading: Ref<boolean>
  /** 保存请求进行中 */
  submitting: Ref<boolean>
  /** 按记录页配置创建的表单实例 */
  form: RecordFormApi<TForm>
  /** 页面标题，随详情变化 */
  title: ComputedRef<string>
  /** 标题下方的说明，声明里没有时为空串 */
  description: ComputedRef<string>
  /** 是否显示保存按钮 */
  canSubmit: boolean
  /** 重新读取详情 */
  reload: () => Promise<void>
  /** 关闭本记录页；仍为当前页签时返回列表 */
  close: () => Promise<void>
}

/**
 * 管理记录页的详情读取、表单编辑、页签标题和保存流程
 * 缓存中的页面仍能读到全局路由变化，因此在创建时固定记录 ID、路径和列表路由名，避免切换页签后操作其他记录
 *
 * @param definition 父页面 `record.ts` 的声明
 * @param formId 字段区的元素 ID，校验失败时按它定位首个错误字段
 * @returns 记录 ID、详情、表单、加载与提交状态，以及重读、关闭方法
 */
export function useRecordPage<TDetail, TForm>(definition: RecordDefinition<TDetail, TForm>, formId: string): RecordPage<TDetail, TForm> {
  const { t } = useI18n()

  const { route, router, closeTab } = useNavigation()

  /** 记录标题同步到多标签页状态中 */
  const tabStore = useMultiTabStore()

  // 1. 固定本记录页的地址和记录 ID，之后不随全局路由变化
  /** 创建时的记录 ID */
  const id = String(route.params.id ?? '')

  /** 创建时的页签路径，关闭和改标题都用它 */
  const path = route.fullPath

  /** 父页面路由名，由路由转换写入 meta */
  const recordOf = typeof route.meta.recordOf === 'string'
    ? route.meta.recordOf
    : undefined

  /** 父列表页路径；找不到父路由时去掉最后一段 */
  const listPath = router.getRoutes().find(item => item.name === recordOf)?.path
    ?? route.path.replace(/\/[^/]*$/, '')

  /** 是否新建 */
  const isNew = id === RECORD_NEW_ID

  /** 读到的详情 */
  const detail = shallowRef<Nullable<TDetail>>(null)

  /** 详情读取只采用最后一次的结果 */
  const detailGuard = useRaceGuard()

  /** 保存请求的提交状态 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 是否显示保存按钮，页面创建时判断一次 */
  const canSubmit = definition.canSubmit?.(isNew) ?? true

  /** 页面标题随详情变化 */
  const title = computed(() => definition.title(detail.value, isNew))

  /** 标题下方的说明 */
  const description = computed(() => definition.description?.(detail.value, isNew) ?? '')

  // 2. 先按默认值创建表单，编辑详情读取后再填入字段并更新页签标题
  /** 使用记录页配置中的规则、默认值和保存方法创建表单 */
  const { form } = useRecordForm<TForm>({
    defaultValues: definition.defaults(null),
    schema: definition.schema(),
    onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
    onSubmit: submit,
  })

  // 每次读取到详情都重置表单，同时更新对应页签的标题
  watch(detail, (value) => {
    if (!value)
      return
    form.reset(definition.defaults(value))
    tabStore.setTabTitle(path, definition.title(value, false))
  })

  /**
   * 读取详情；新建时只设置页签标题，重复读取时忽略旧请求的结果和错误
   */
  async function reload() {
    if (isNew) {
      tabStore.setTabTitle(path, definition.title(null, true))
      return
    }
    await detailGuard.run(async (isStale) => {
      try {
        const result = await definition.fetch(id)

        if (!isStale())
          detail.value = result
      }
      catch (error) {
        if (!isStale())
          toastRequestError(error)
      }
    })
  }

  /**
   * 关闭本记录页；只有它仍为当前页签且成功关闭时才返回列表，列表尚未打开时会新建页签
   */
  async function close() {
    await closeTab(path, listPath)
  }

  /**
   * 按新建或编辑保存；成功后执行声明里的回调并关闭页签
   * @param value 表单校验通过后的完整值
   */
  async function submit(value: TForm) {
    // 1. 按新建或编辑保存，编辑时必须已有详情，才能保留记录 ID 和版本等信息
    startSubmit()
    try {
      if (isNew) {
        await definition.create(value)
        toast.success(t('common.createSuccess'))
      }
      else {
        // 提交时的详情，保存期间不跟随重新读取变化
        const current = detail.value

        // 编辑时没有详情，说明读取失败或尚未完成；提示失败并留在页面
        if (!current) {
          toast.error(t('http.operationFailed'))
          return
        }
        await definition.update(current, value)
        toast.success(t('common.updateSuccess'))
      }

      // 2. 先完成保存后的回调，再关闭记录页并返回列表
      await definition.onSaved?.()
      await close()
    }
    finally {
      // 3. 保存、后续回调或跳转结束后，统一清除提交中的状态
      stopSubmit()
    }
  }

  // 3. 创建页面后读取详情，缓存页面切换回来时沿用已有表单状态
  void reload()

  return {
    id,
    isNew,
    detail,
    loading: detailGuard.loading,
    submitting,
    form,
    title,
    description,
    canSubmit,
    reload,
    close,
  }
}
