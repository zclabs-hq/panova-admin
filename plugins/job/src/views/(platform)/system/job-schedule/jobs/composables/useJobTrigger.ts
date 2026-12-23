import type { JobTaskResult } from '#/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { onScopeDispose, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchJobGroups, fetchJobTaskTrigger } from '#/service/api'
import { parseJobAddressList } from '../../shared'

/** 手动执行只提交一次请求，成功提示不代表业务执行完成 */
export function useJobTrigger() {
  const { t } = useI18n()

  /** 手动执行抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 请求中禁用提交与字段，避免重复派发 */
  const { state: saving, setTrue: startSave, setFalse: stopSave } = useBoolean()

  /** 本次手动执行的目标任务 */
  const job = shallowRef<JobTaskResult | null>(null)

  /** 当前任务所属执行器组的注册地址 */
  const addresses = ref<string[]>([])

  /** 地址查询单独加载，不阻断原有手动指定能力 */
  const { state: addressLoading, setTrue: startAddressLoad, setFalse: stopAddressLoad } = useBoolean()

  /** 读取失败时允许在当前弹层重试 */
  const { state: addressFailed, setTrue: markAddressFailed, setFalse: clearAddressFailed } = useBoolean()

  /** 取消已关闭或已切换任务的地址请求 */
  let addressRequest: AbortController | null = null

  /** 使旧响应失效，不能把另一组地址填进当前任务 */
  let generation = 0

  /** 取消过期的地址读取 */
  function cancelAddressRequest() {
    generation += 1
    addressRequest?.abort()
    addressRequest = null
    stopAddressLoad()
  }

  /** 只从当前用户有权访问的分组中取目标任务的地址 */
  async function loadAddresses() {
    // 捕获本次任务，后续不跟随选择变化
    const current = job.value

    if (!open.value || !current)
      return
    cancelAddressRequest()

    // 检查当前请求是否仍有效，再决定是否处理返回值
    const version = generation

    addressRequest = new AbortController()
    startAddressLoad()
    clearAddressFailed()
    try {
      // 列表接口已按 Panova 分组授权过滤
      const groups = await fetchJobGroups({ signal: addressRequest.signal })

      if (version !== generation || !open.value || job.value?.id !== current.id)
        return

      const group = groups.find(item => item.id === current.jobGroup)

      // 手动地址组和自动注册组沿用各自已有地址
      const candidates = group?.registryList?.length
        ? group.registryList
        : parseJobAddressList(group?.addressList)

      addresses.value = [
        ...new Set(candidates.map(address => address.trim()).filter(Boolean)),
      ]
    }
    catch {
      if (version === generation && open.value)
        markAddressFailed()
    }
    finally {
      if (version === generation) {
        addressRequest = null
        stopAddressLoad()
      }
    }
  }

  /** 关闭弹层后停止地址读取，保留任务本身的配置 */
  function handleCloseSheet() {
    hideSheet()
    cancelAddressRequest()
  }

  onScopeDispose(cancelAddressRequest)

  /**
   * 打开当前任务的执行参数表单
   * @param row 用户选择的任务
   */
  function handleOpenSheet(row: JobTaskResult) {
    cancelAddressRequest()
    job.value = row
    addresses.value = []
    clearAddressFailed()
    showSheet()
    void loadAddresses()
  }

  /**
   * 原样传递参数和地址，不对失败请求自动重试
   * @param executorParam 本次执行参数
   * @param addressList 指定执行器地址
   */
  async function handleSubmit(executorParam: string, addressList: string) {
    if (!job.value || saving.value)
      return
    startSave()
    try {
      await fetchJobTaskTrigger(job.value.id, { executorParam, addressList })
      handleCloseSheet()
      toast.success(t('page.job.triggerAccepted'))
    }
    finally {
      stopSave()
    }
  }

  return {
    open,
    handleCloseSheet,
    saving,
    job,
    handleOpenSheet,
    handleSubmit,
    addresses,
    addressLoading,
    addressFailed,
    loadAddresses,
  }
}
