import type { MaybeRefOrGetter } from 'vue'
import type { JobGlueVersionResult, JobTaskResult } from '#/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref, shallowRef, toValue, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchJobGlue, fetchJobGlueHistory, fetchJobGlueSave } from '#/service/api'

/**
 * GLUE 源码、历史及保存状态，切换任务时丢弃过期结果
 * @param open 抽屉是否打开
 * @param job 当前任务
 */
export function useJobGlue(open: MaybeRefOrGetter<boolean>, job: MaybeRefOrGetter<JobTaskResult | null>) {
  const { t } = useI18n()

  /** 当前用户的权限状态 */
  const auth = useAuthStore()

  /** 正在编辑的 GLUE 源码 */
  const source = ref('')

  /** GLUE 版本说明 */
  const remark = ref('')

  /** GLUE 历史版本 */
  const history = shallowRef<JobGlueVersionResult[]>([])

  /** 当前载入编辑区的历史版本；直接修改字段后不再标记为选中 */
  const selectedVersionId = ref<number | null>(null)

  /** 当前任务版本号，选择历史脚本时不覆盖 */
  let taskVersion: Nullable<number> = null

  /** 源码必填校验提示 */
  const sourceError = ref('')

  /** 版本说明长度校验提示 */
  const remarkError = ref('')

  /** 数据读取中的状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 源码或历史读取失败时禁止保存，等待用户重试 */
  const { state: readFailed, setTrue: markReadFailed, setFalse: clearReadFailed } = useBoolean()

  /** 提交请求的进行状态 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  let generation = 0

  /**
   * 读取任务源码及有权查看的历史
   */
  async function load() {
    // 1. 固定当前任务和请求轮次，切换任务后忽略旧响应
    const current = toValue(job)

    if (!toValue(open) || !current)
      return

    // 本轮请求标识
    const version = ++generation

    startLoading()
    clearReadFailed()
    try {
      // 2. 并行读取源码和有权查看的版本历史
      const [detail, versions] = await Promise.all([
        fetchJobGlue(current.id),
        auth.hasPerm('job:glue:history')
          ? fetchJobGlueHistory(current.id)
          : [],
      ])

      if (version !== generation)
        return

      // 3. 仅把当前任务的数据写入编辑区，记录版本号并清除旧版本选择和校验错误
      taskVersion = detail.version
      source.value = detail.glueSource ?? ''
      remark.value = detail.glueRemark ?? ''
      history.value = versions
      selectedVersionId.value = null
      sourceError.value = ''
      remarkError.value = ''
    }
    catch (error) {
      if (version === generation) {
        taskVersion = null
        markReadFailed()
        toastRequestError(error)
      }
    }
    finally {
      if (version === generation)
        stopLoading()
    }
  }

  watch([
    () => toValue(open),
    () => toValue(job)?.id,
  ], ([isOpen]) => {
    // 切换任务或关闭抽屉时立即移除旧源码，旧请求结果也不能再写回
    generation++
    taskVersion = null
    source.value = ''
    remark.value = ''
    history.value = []
    selectedVersionId.value = null
    sourceError.value = ''
    remarkError.value = ''
    stopLoading()
    clearReadFailed()
    if (isOpen)
      void load()
  }, { immediate: true })

  /**
   * 保存源码并刷新版本历史
   */
  async function save(): Promise<boolean> {
    // 1. 确认任务已成功加载，再校验源码和版本说明
    const current = toValue(job)

    if (saving.value || loading.value || readFailed.value || !current || taskVersion == null)
      return false

    sourceError.value = source.value.trim()
      ? ''
      : t('form.required')
    remarkError.value = remark.value.trim().length >= 4 && remark.value.length <= 100
      ? ''
      : t('form.invalid')
    if (sourceError.value || remarkError.value)
      return false

    // 2. 记录当前请求轮次，保存期间切换任务后不再显示旧结果
    const version = generation

    startSaving()
    try {
      await fetchJobGlueSave(current.id, {
        glueSource: source.value,
        glueRemark: remark.value,
        version: taskVersion,
      })
      if (version !== generation || !toValue(open) || toValue(job)?.id !== current.id)
        return false

      // 3. 保存目标仍在当前抽屉中时，重新读取源码和版本历史
      toast.success(t('common.saveSuccess'))
      await load()
      return true
    }
    catch (error) {
      if (version === generation)
        toastRequestError(error)
      return false
    }
    finally { stopSaving() }
  }

  /**
   * 编辑字段时取消历史版本的选中标记，源码保持用户输入原样
   * @param value 当前源码
   */
  function updateSource(value: string) {
    source.value = value
    sourceError.value = ''
    selectedVersionId.value = null
  }

  /**
   * 修改说明时取消历史版本选中标记
   * @param value 当前版本说明
   */
  function updateRemark(value: string) {
    remark.value = value
    remarkError.value = ''
    selectedVersionId.value = null
  }
  /**
   * 将历史版本载入编辑区
   * @param version 选中的历史版本
   */
  function selectVersion(version: JobGlueVersionResult) {
    source.value = version.glueSource
    remark.value = version.glueRemark
    selectedVersionId.value = version.id
    sourceError.value = ''
    remarkError.value = ''
  }
  return {
    source,
    remark,
    history,
    selectedVersionId,
    sourceError,
    remarkError,
    loading,
    readFailed,
    saving,
    load,
    save,
    selectVersion,
    updateSource,
    updateRemark,
  }
}
