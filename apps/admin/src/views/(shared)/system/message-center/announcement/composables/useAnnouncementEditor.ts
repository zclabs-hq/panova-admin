import type { AnnouncementResult } from '@panova/framework/service/api'
import type { AnnouncementAttachmentDraft, AnnouncementForm } from '../shared/announcement-form'
import { useDict } from '@panova/framework/composables/useDict'
import { ANNOUNCEMENT_STATUS, ANNOUNCEMENT_TARGET_TENANT_MODE, DICT_TYPE } from '@panova/framework/enums'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import {
  fetchAnnouncement,
  fetchAnnouncementAttachmentUpload,
  fetchAnnouncementCreate,
  fetchAnnouncementPublish,
  fetchAnnouncementUpdate,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  emptyAnnouncementForm,
  toAnnouncementForm,
  toAnnouncementParams,
} from '../shared/announcement-form'
import { useAnnouncementOptions } from './useAnnouncementOptions'

/** 保存后要执行的动作 */
export type AnnouncementSaveAction = 'save' | 'publish'

/** 编辑抽屉配置 */
export interface UseAnnouncementEditorOptions {
  /** 能否投放到租户，决定是否显示和提交投放设置 */
  targetTenants: boolean
  /** 保存后刷新列表 */
  onSaved: () => Promise<void> | void
}

/**
 * 公告编辑抽屉：新建、编辑草稿和预约、修正已发布公告的内容；草稿可以保存后直接发布
 * 发布失败时草稿已经保存，列表刷新后可以修正再发布
 *
 * @param editorOptions 投放能力和保存后的回调
 * @returns 抽屉状态、候选、表单初始值和提交方法
 */
export function useAnnouncementEditor(editorOptions: UseAnnouncementEditorOptions) {
  /** 投放能力和保存回调 */
  const { targetTenants, onSaved } = editorOptions

  const { t } = useI18n()

  /** 消息渠道字典 */
  const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

  /** 阅读要求字典 */
  const readRequirementDict = useDict(DICT_TYPE.ANNOUNCEMENT_READ_REQUIREMENT)

  /** 投放租户字典 */
  const tenantModeDict = useDict(DICT_TYPE.ANNOUNCEMENT_TARGET_TENANT_MODE)

  /** 投放人员字典 */
  const memberTypeDict = useDict(DICT_TYPE.ANNOUNCEMENT_TARGET_MEMBER_TYPE)

  /** 抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 读取详情或提交中 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 正在上传附件 */
  const { state: uploading, setTrue: startUpload, setFalse: stopUpload } = useBoolean()

  /** 正在编辑的公告，新建时为空 */
  const editing = shallowRef<Nullable<AnnouncementResult>>(null)

  /** 打开时的表单值 */
  const initial = shallowRef<AnnouncementForm>(emptyAnnouncementForm())

  /** 打开时才读取候选 */
  const options = useAnnouncementOptions({
    enabled: () => open.value,
    targetTenants,
  })

  /** 已发布的公告只能修正内容，发布范围和阅读要求保持不变 */
  const contentOnly = computed(() => editing.value?.status === ANNOUNCEMENT_STATUS.PUBLISHED)

  /** 草稿和新建可以保存后发布 */
  const publishable = computed(() => editing.value == null || editing.value.status === ANNOUNCEMENT_STATUS.DRAFT)

  /** 已发布公告不能修改的设置，用文字展示，展开后可核对完整范围 */
  const publishedSummary = computed(() => {
    const current = editing.value

    if (!current || !contentOnly.value) {
      return []
    }

    const summary = [
      {
        label: t('page.system.announcement.section.scope'),
        value: current.receiverScope.map(options.scopeLabel).join(t('common.clauseSeparator')) || t('page.system.announcement.emptySetting'),
      },
      {
        label: t('page.system.announcement.field.lockReceiver'),
        value: t(current.lockReceiverFlag ? 'common.yes' : 'common.no'),
      },
      {
        label: t('page.system.announcement.field.readRequirement'),
        value: readRequirementDict.label(current.readRequirement),
      },
      {
        label: t('page.system.announcement.field.notifyChannels'),
        value: current.notifyChannels.map(channel => channelDict.label(channel)).join(t('common.listSeparator')) || t('page.system.announcement.emptySetting'),
      },
    ]

    if (targetTenants) {
      summary.push({
        label: t('page.system.announcement.target.tenants'),
        value: current.targetTenantMode === ANNOUNCEMENT_TARGET_TENANT_MODE.SPECIFIED
          ? (current.targetTenantIds ?? []).map(id => options.tenantOptions.value.find(item => item.value === id)?.label ?? id).join(t('common.listSeparator'))
          : current.targetTenantMode
            ? tenantModeDict.label(current.targetTenantMode)
            : t('page.system.announcement.target.none'),
      })
      if (current.targetTenantMode && current.targetMemberType) {
        summary.push({
          label: t('page.system.announcement.target.members'),
          value: memberTypeDict.label(current.targetMemberType),
        })
      }
    }
    if (current.receiptDeadline) {
      summary.push({
        label: t('page.system.announcement.field.receiptDeadline'),
        value: formatDateTime(current.receiptDeadline),
      })
    }
    if (current.publishedAt) {
      summary.push({
        label: t('page.system.announcement.column.publishedAt'),
        value: formatDateTime(current.publishedAt),
      })
    }
    return summary
  })

  /** 清除上次编辑的公告，用空表单打开抽屉 */
  function handleOpenCreateSheet() {
    editing.value = null
    initial.value = emptyAnnouncementForm()
    showSheet()
  }

  /**
   * 编辑公告：先读取含正文和附件的详情
   *
   * @param row 列表中的公告
   */
  async function handleOpenEditSheet(row: AnnouncementResult) {
    startSubmit()
    try {
      const detail = await fetchAnnouncement(row.id)

      editing.value = detail
      initial.value = toAnnouncementForm(detail)
      showSheet()
    }
    finally {
      stopSubmit()
    }
  }

  /**
   * 上传并登记附件，失败时提示后返回空，不中断后续文件
   *
   * @param file 选择的文件
   * @returns 表单附件，失败时为空
   */
  async function uploadAttachment(file: File): Promise<Nullable<AnnouncementAttachmentDraft>> {
    startUpload()
    try {
      const saved = await fetchAnnouncementAttachmentUpload(file)

      return { id: saved.id, name: saved.originalName, available: true }
    }
    catch (error) {
      toastRequestError(error)
      return null
    }
    finally {
      stopUpload()
    }
  }

  /**
   * 保存公告；选择发布时保存后立即发布，有将来的定时发布时间时进入预约
   *
   * @param value 表单值
   * @param action 保存或保存后发布
   */
  async function handleSubmit(value: AnnouncementForm, action: AnnouncementSaveAction) {
    // 1. 固定本次编辑对象和版本，将表单转换为保存参数
    const current = editing.value

    // 发布部门名称，候选尚未返回时沿用原名称
    const deptName = value.publishDeptId
      ? options.deptName(value.publishDeptId) ?? current?.publishDeptName
      : undefined

    const params = toAnnouncementParams(value, { targetTenants, publishDeptName: deptName })

    startSubmit()
    try {
      // 2. 先保存草稿或内容修改，发布时使用本次保存返回的 ID 和版本号
      const saved = current
        ? await fetchAnnouncementUpdate(current.id, { ...params, version: current.version })
        : await fetchAnnouncementCreate(params)

      // 3. 按操作选择立即发布或预约发布，失败时分别提示保存与发布的结果
      if (action === 'publish') {
        try {
          await fetchAnnouncementPublish(saved.id, saved.version)
          toast.success(value.scheduledAt
            ? t('page.system.announcement.scheduled')
            : t('page.system.announcement.published'))
        }
        catch (error) {
          toast.warning(t('page.system.announcement.savedNotPublished'))
          toastRequestError(error)
        }
      }
      else {
        toast.success(t('page.system.announcement.saved'))
      }

      // 4. 关闭编辑抽屉并刷新列表，发布失败的草稿也会显示在列表中
      hideSheet()
      await onSaved()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    targetTenants,
    open,
    handleCloseSheet: hideSheet,
    submitting,
    uploading,
    editing,
    initial,
    options,
    contentOnly,
    publishable,
    publishedSummary,
    handleOpenCreateSheet,
    handleOpenEditSheet,
    uploadAttachment,
    handleSubmit,
  }
}

export type UseAnnouncementEditorReturn = ReturnType<typeof useAnnouncementEditor>
