import type { MessageTemplateResult } from '@panova/framework/service/api'
import type { TemplateForm, TemplatePreviewTarget } from '../shared/template-form'
import { useFormAction } from '@panova/framework/composables/table-page'
import { t } from '@panova/framework/locales'
import {
  fetchMessageTemplate,
  fetchMessageTemplateCreate,
  fetchMessageTemplateDraft,
  fetchMessageTemplateUpdate,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toOptionalText } from '@panova/utils/value'
import { hashKey, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import {
  savedTemplateId,
  templateDetailKey,
  templateDraftKey,
  templateQueryScope,
  toCreateParams,
  toUpdateParams,
} from '../shared/template-form'
import { useMessageTemplatePreview } from './useMessageTemplatePreview'
import { useMessageTemplateTest } from './useMessageTemplateTest'

/** 编辑器保存后的回调 */
export interface MessageTemplateEditorOptions {
  /** 新建成功后执行，参数为新模板的 ID 和编码；后端已把它关联到草稿所属的场景 */
  onCreated?: (id: string, code: string) => Promise<void> | void
  /** 新建或修改成功后执行，例如刷新列表 */
  onSaved?: () => Promise<void> | void
}

/**
 * 共用模板编辑抽屉，支持预览与测试，测试前保存改动，新建成功后转为编辑
 *
 * @param options 保存后的回调
 * @returns 抽屉状态与操作
 */
export function useMessageTemplateEditor(options: MessageTemplateEditorOptions = {}) {
  /** 新建转编辑时直接使用刚保存的详情 */
  const createdForTest = ref<string>()

  /** 保存后测试的保存中状态 */
  const { state: savingForTest, setTrue: startSaveForTest, setFalse: stopSaveForTest } = useBoolean()

  /** 保存后刷新模板缓存 */
  const queryClient = useQueryClient()

  /** 新建模板所属的场景；关闭抽屉后保留，避免关闭动画期间内容切回加载状态 */
  const draftScene = ref('')

  /** 作为新模板初始内容的模板编码，空串表示场景当前的默认模板 */
  const draftSource = ref('')

  /**
   * 新建模板，后端把它关联到草稿所属的场景
   *
   * @param value 表单值
   * @returns 新模板的 ID
   */
  async function createTemplate(value: TemplateForm): Promise<string> {
    const draft = queryClient.getQueryData<MessageTemplateResult>(templateDraftKey(draftScene.value, draftSource.value))

    if (!draft) {
      throw new Error(t('page.system.messageTemplate.draftNotLoaded'))
    }

    const params = toCreateParams(value, draft)

    const id = await fetchMessageTemplateCreate(params)

    await options.onCreated?.(id, params.code)
    return id
  }

  /**
   * 修改模板，带上读取详情时的版本号和关联场景的短信账号；详情未读取时用列表行
   *
   * @param row 编辑中的模板
   * @param value 表单值
   * @returns 保存请求
   */
  function updateTemplate(row: MessageTemplateResult, value: TemplateForm): Promise<unknown> {
    const id = savedTemplateId(row) ?? ''

    const loaded = queryClient.getQueryData<MessageTemplateResult>(templateDetailKey(id))

    return fetchMessageTemplateUpdate(id, toUpdateParams(value, loaded ?? row))
  }

  /**
   * 刷新模板缓存，保留本次保存后刚读到的详情
   *
   * @param savedId 已写回缓存的模板 ID
   */
  async function afterSave(savedId?: string) {
    const savedKey = savedId
      ? hashKey(templateDetailKey(savedId))
      : undefined

    await queryClient.invalidateQueries({
      queryKey: templateQueryScope(),
      predicate: query => query.queryHash !== savedKey,
    })
    await options.onSaved?.()
  }

  /** 新建与编辑抽屉 */
  const form = useFormAction<MessageTemplateResult, TemplateForm>({
    create: createTemplate,
    update: updateTemplate,
    onSuccess: () => afterSave(),
  })

  /** 编辑中的模板 ID，新建时为空 */
  const editingId = computed(() => form.mode.value === 'edit'
    ? savedTemplateId(form.row.value)
    : undefined)

  /** 是否在新建模板 */
  const creating = computed<boolean>(() => form.mode.value === 'create')

  /** 编辑中的模板详情，或新建时的草稿 */
  const detailQuery = useQuery({
    queryKey: computed(() => (creating.value
      ? templateDraftKey(draftScene.value, draftSource.value)
      : templateDetailKey(editingId.value ?? ''))),
    queryFn: () => (creating.value
      ? fetchMessageTemplateDraft(draftScene.value, toOptionalText(draftSource.value))
      : fetchMessageTemplate(editingId.value ?? '')),
    enabled: computed(() => form.open.value && (creating.value
      ? draftScene.value !== ''
      : editingId.value != null)),
    staleTime: computed(() => createdForTest.value && createdForTest.value === editingId.value
      ? Infinity
      : 0),
  })

  /** 编辑中的模板或草稿，含内容和变量；没返回或已切换目标时为空 */
  const detail = computed<Nullable<MessageTemplateResult>>(() => {
    const data = detailQuery.data.value

    if (!data) {
      return null
    }
    if (creating.value) {
      return savedTemplateId(data) == null && data.scenes[0]?.sceneCode === draftScene.value
        ? data
        : null
    }
    return savedTemplateId(data) === editingId.value
      ? data
      : null
  })

  /** 预览的变量范围：编辑时按模板，新建时按场景 */
  const previewTarget = computed<Nullable<TemplatePreviewTarget>>(() => {
    if (creating.value) {
      return draftScene.value === ''
        ? null
        : { sceneCode: draftScene.value }
    }
    return editingId.value == null
      ? null
      : { templateId: editingId.value }
  })

  /** 后端预览 */
  const preview = useMessageTemplatePreview(previewTarget)

  /** 测试发送 */
  const test = useMessageTemplateTest()

  /**
   * 按 ID 打开一份模板，用于场景配置页查看预置模板；详情返回前抽屉显示加载中
   *
   * @param id 模板 ID
   * @param name 模板名称
   */
  function handleOpenByIdSheet(id: string, name: string) {
    form.handleOpenEditSheet({
      id,
      name,
      preset: false,
      readonly: true,
      scenes: [],
      channels: [],
      locales: [],
      defaultLocale: '',
    })
  }

  /**
   * 在场景中新建模板，以指定模板的内容作为初始内容，未指定时使用场景当前的默认模板
   *
   * @param sceneCode 场景编码
   * @param templateCode 作为初始内容的模板编码，须是场景的可用模板
   */
  function handleOpenCreateSheet(sceneCode: string, templateCode?: string) {
    draftScene.value = sceneCode
    draftSource.value = templateCode ?? ''
    form.handleOpenCreateSheet()
  }

  /**
   * 测试前保存编辑中的内容，抽屉保持打开，便于测试后继续调整；新建的模板保存后转为编辑
   * 返回前抽屉已关闭或换了目标时只完成保存，不改动后来打开的抽屉
   *
   * @param value 表单值
   * @returns 保存后的模板；失败或抽屉已不是发起时的那次打开时为 null
   */
  async function saveForTest(value: TemplateForm): Promise<Nullable<MessageTemplateResult>> {
    // 抽屉是否还停在发起时的那次打开
    let isCurrent = form.captureOpen()

    // 发起时是否在新建，返回时抽屉可能已换成其他模板
    const wasCreating = creating.value

    startSaveForTest()
    try {
      // 1. 新建或修改，测试发送只能使用已保存的内容
      let id = editingId.value

      if (wasCreating) {
        id = await createTemplate(value)
      }
      else if (form.row.value) {
        await updateTemplate(form.row.value, value)
      }
      if (id == null) {
        return null
      }

      // 2. 旧抽屉不能写回详情，打开时发出的查询也不能覆盖保存后的版本
      const key = templateDetailKey(id)

      if (isCurrent())
        await queryClient.cancelQueries({ queryKey: key, exact: true })

      const saved = isCurrent()
        ? await fetchMessageTemplate(id)
        : null

      if (!saved || !isCurrent()) {
        await afterSave(id)
        return null
      }
      queryClient.setQueryData(key, saved)

      // 3. 新建的转为编辑，后续保存带上版本号；转为编辑会重新打开抽屉，之后按这次打开判断
      if (wasCreating) {
        createdForTest.value = id
        form.handleOpenEditSheet(saved)
        isCurrent = form.captureOpen()
      }
      await afterSave(id)
      return isCurrent()
        ? saved
        : null
    }
    catch (error) {
      toastRequestError(error)
      return null
    }
    finally {
      createdForTest.value = undefined
      stopSaveForTest()
    }
  }

  return {
    form,
    creating,
    detail,
    preview,
    test,
    savingForTest,
    saveForTest,
    handleOpenByIdSheet,
    handleOpenCreateSheet,
  }
}

export type UseMessageTemplateEditorReturn = ReturnType<typeof useMessageTemplateEditor>
