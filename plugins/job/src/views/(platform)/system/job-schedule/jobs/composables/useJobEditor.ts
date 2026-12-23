import type { Ref } from 'vue'
import type { JOB_SCHEDULE_TYPE } from '#/enums'
import type { JobGroupResult, JobTaskResult } from '#/service/api'
import type { JobTaskFormValues } from '../shared'
import { useFormAction } from '@panova/framework/composables/table-page'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref } from 'vue'
import { fetchJobTask, fetchJobTaskCreate, fetchJobTaskNextTime, fetchJobTaskUpdate } from '#/service/api'
import { createJobForm, pickJobForm } from '../shared'

/**
 * 复用项目编辑流程，详情读取与调度预览保留各自的加载状态
 * @param groups 可访问执行器
 * @param selectedGroup 当前筛选的执行器
 * @param refresh 保存后的列表刷新
 */
export function useJobEditor(groups: Ref<JobGroupResult[]>, selectedGroup: () => number | undefined, refresh: () => Promise<void>) {
  /** 新增、修改、保存提示与关闭由公共流程管理 */
  const form = useFormAction<JobTaskResult, JobTaskFormValues>({
    create: fetchJobTaskCreate,
    update: (row, value) => fetchJobTaskUpdate(row.id, { ...value, version: row.version }),
    onSuccess: refresh,
  })

  /** 编辑已有任务时先读取最新配置 */
  const { state: detailLoading, setTrue: startDetailLoad, setFalse: stopDetailLoad } = useBoolean()

  /** 请求中的预览按钮反馈 */
  const { state: previewLoading, setTrue: startPreview, setFalse: stopPreview } = useBoolean()

  /** 当前表单配置对应的预览结果 */
  const nextTimes = ref<string[]>([])

  /** 每次打开或预览使旧响应失效 */
  let previewVersion = 0

  /** 编辑回显与新建默认值保持接口字段完整 */
  const formValues = computed<JobTaskFormValues>(() => form.row.value
    ? pickJobForm(form.row.value)
    : {
        ...createJobForm(),
        jobGroup: selectedGroup() ?? groups.value[0]?.id ?? 0,
      })

  /** 清除上一条任务的预览，避免将旧时间显示在新配置下 */
  function clearPreview() {
    previewVersion += 1
    nextTimes.value = []
    stopPreview()
  }

  /** 打开新建任务表单 */
  function handleOpenCreateSheet() {
    clearPreview()
    form.handleOpenCreateSheet()
  }

  /**
   * 读取最新任务后打开编辑，加载期间忽略重复点击
   * @param row 当前任务
   */
  async function handleEdit(row: JobTaskResult) {
    if (detailLoading.value)
      return
    startDetailLoad()
    try {
      const current = await fetchJobTask(row.id)

      clearPreview()
      form.handleOpenEditSheet(current)
    }
    finally {
      stopDetailLoad()
    }
  }

  /**
   * 只接受最后一次调度预览的响应
   * @param scheduleType 调度类型
   * @param scheduleConf 当前调度配置
   */
  async function previewNextTime(scheduleType: JOB_SCHEDULE_TYPE, scheduleConf: string) {
    // 捕获本次预览序号
    const version = ++previewVersion

    nextTimes.value = []
    startPreview()
    try {
      // 原生预览返回上海日历文本
      const result = await fetchJobTaskNextTime(scheduleType, scheduleConf)

      if (version === previewVersion)
        nextTimes.value = result
    }
    catch (error) {
      if (version === previewVersion)
        toastRequestError(error)
    }
    finally {
      if (version === previewVersion)
        stopPreview()
    }
  }

  return {
    form,
    formValues,
    detailLoading,
    nextTimes,
    previewLoading,
    handleOpenCreateSheet,
    handleEdit,
    previewNextTime,
    clearPreview,
  }
}
