<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { AnnouncementSaveAction, UseAnnouncementEditorReturn } from '../composables/useAnnouncementEditor'
import type { AnnouncementAttachmentDraft } from '../shared/announcement-form'
import { ChevronRight, Paperclip, X } from '@lucide/vue'
import { FormDateTimePicker, FormField, FormGrid, FormSection, FormSheet, LabeledCheckbox } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { ANNOUNCEMENT_READ_REQUIREMENT, ANNOUNCEMENT_TARGET_MEMBER_TYPE, ANNOUNCEMENT_TARGET_TENANT_MODE, DICT_TYPE, MESSAGE_PRIORITY } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { ReceiverRuleList } from '@panova/framework/mechanisms/receiver-rule'
import { useAuthStore } from '@panova/framework/stores/auth'
import { RichTextEditor } from '@panova/rich-text'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { toast } from '@panova/ui/lib/toast'
import { isEnumValue } from '@panova/utils/value'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useFileDialog } from '@vueuse/core'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageChannelCheckboxes, toSceneRuleCandidates } from '../../scene'
import { useAnnouncementSchema } from '../form/schema'
import {
  ANNOUNCEMENT_ATTACHMENT_MAX,
  ANNOUNCEMENT_EXTRA_DISPLAY_MODES,
  ANNOUNCEMENT_RULE_TYPES,
  ANNOUNCEMENT_SUMMARY_MAX,
  ANNOUNCEMENT_TITLE_MAX,
  emptyAnnouncementForm,
  NO_TARGET,
  toSectionRecommend,
} from '../shared/announcement-form'

// 公告编辑抽屉：内容、发布范围与展示设置；已发布公告的锁定设置以摘要展示
defineOptions({ name: 'AnnouncementOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 公告编辑状态 */
  editor: UseAnnouncementEditorReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 栏目字典 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 公告表单校验规则 */
const schema = useAnnouncementSchema()

/** 本次提交是保存还是保存后发布 */
const pendingAction = ref<AnnouncementSaveAction>('save')

/** 公告表单：首次提交时才校验，之后改为输入即校验；校验不通过时提示并定位到第一个错误字段 */
const form = useForm({
  onSubmitInvalid: () => {
    toast.error(t('page.system.announcement.validation.invalid'))
    void focusFirstInvalidField(formId)
  },
  defaultValues: emptyAnnouncementForm(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmit: ({ value }) => props.editor.handleSubmit(value, pendingAction.value),
})

/** 当前表单值 */
const values = form.useStore(state => state.values)

/** 已发布的公告只修正内容 */
const contentOnly = computed(() => props.editor.contentOnly.value)

/** 紧急程度选项 */
const urgencyOptions = useDict(DICT_TYPE.MESSAGE_PRIORITY).options

/** 阅读要求选项 */
const readOptions = useDict(DICT_TYPE.ANNOUNCEMENT_READ_REQUIREMENT).options

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 公告展示方式字典 */
const displayModeDict = useDict(DICT_TYPE.ANNOUNCEMENT_DISPLAY_MODE)

/** 投放租户字典 */
const tenantModeDict = useDict(DICT_TYPE.ANNOUNCEMENT_TARGET_TENANT_MODE)

/** 投放租户范围选项，首项「不投放」不属于字典，其余取字典 */
const targetModeOptions = computed<SelectOption[]>(() => [
  {
    label: t('page.system.announcement.target.none'),
    value: NO_TARGET,
  },
  ...tenantModeDict.options.value,
])

/** 投放人员选项 */
const memberTypeOptions = useDict(DICT_TYPE.ANNOUNCEMENT_TARGET_MEMBER_TYPE).options

/** 统一回执截止只用于锁定接收人且需要回执的公告 */
const deadlineVisible = computed(() => values.value.lockReceiver && values.value.readRequirement === ANNOUNCEMENT_READ_REQUIREMENT.RECEIPT)

/** 抽屉标题区分新增、编辑草稿和修正已发布公告 */
const title = computed(() => {
  if (!props.editor.editing.value) {
    return t('page.system.announcement.create')
  }
  return contentOnly.value
    ? t('page.system.announcement.editPublished')
    : t('page.system.announcement.edit')
})

// 打开抽屉时重置为本次编辑的初始值；关闭期间保留内容供动画使用
watch(() => props.editor.open.value, (opened) => {
  if (opened) {
    form.reset(props.editor.initial.value)
  }
}, { immediate: true })

/** 抽屉关闭时结束本次编辑 */
const open = computed({
  get: () => props.editor.open.value,
  set: (v) => {
    if (!v) {
      props.editor.handleCloseSheet()
    }
  },
})

/**
 * 选择栏目，草稿阶段带出字典项中的推荐设置，管理员仍可修改
 *
 * @param code 栏目编码
 */
function handleSectionChange(code: string) {
  // 1. 写入新选中的栏目编码；仅编辑正文或清空栏目时不覆盖其他字段
  form.setFieldValue('sectionCode', code)
  if (contentOnly.value || !code) {
    return
  }

  // 2. 按栏目字典扩展配置填入推荐的阅读要求、接收范围锁定、紧急程度与展示方式
  const recommend = toSectionRecommend(sections.extra(code))

  if (recommend.readRequirement) {
    form.setFieldValue('readRequirement', recommend.readRequirement)
  }
  if (recommend.lockReceiver != null) {
    form.setFieldValue('lockReceiver', recommend.lockReceiver)
  }
  if (recommend.urgency) {
    form.setFieldValue('urgency', recommend.urgency)
  }
  if (recommend.displayModes) {
    form.setFieldValue('displayModes', recommend.displayModes)
  }
}

/**
 * 勾选或取消列表中的一项
 *
 * @param current 当前列表
 * @param item 勾选或取消的值
 * @param checked 是否勾选
 * @returns 新列表
 */
function toggle<T>(current: T[], item: T, checked: boolean): T[] {
  return checked
    ? [
        ...current.filter(value => value !== item),
        item,
      ]
    : current.filter(value => value !== item)
}

/**
 * 上传选中的文件，逐个追加到附件列表
 *
 * @param files 选中的文件
 */
async function uploadAttachments(files: File[]) {
  for (const file of files) {
    if (values.value.attachments.length >= ANNOUNCEMENT_ATTACHMENT_MAX) {
      break
    }

    // oxlint-disable-next-line no-await-in-loop -- 逐个上传，便于在达到上限时停止
    const saved = await props.editor.uploadAttachment(file)

    if (saved) {
      form.setFieldValue('attachments', [...values.value.attachments, saved])
    }
  }
}

/** 附件文件选择；选择后重置，便于再次选择同一文件 */
const { open: openAttachmentDialog, onChange: onAttachmentsSelected } = useFileDialog({ multiple: true, reset: true })

onAttachmentsSelected((selected) => {
  if (selected?.length)
    void uploadAttachments(Array.from(selected))
})

/**
 * 从表单的附件列表中移除，保存公告时才生效
 *
 * @param attachment 要移除的附件
 */
function removeAttachment(attachment: AnnouncementAttachmentDraft) {
  form.setFieldValue('attachments', values.value.attachments.filter(item => item.id !== attachment.id))
}

/**
 * 选择器的值收窄为投放范围
 *
 * @param value 选择器返回的原始值
 * @returns 投放范围，其他值视为不投放
 */
function toTargetMode(value: unknown): ANNOUNCEMENT_TARGET_TENANT_MODE | typeof NO_TARGET {
  return Object.values(ANNOUNCEMENT_TARGET_TENANT_MODE).find(item => item === value) ?? NO_TARGET
}

/**
 * 选择器的值收窄为阅读要求
 *
 * @param value 选择器返回的原始值
 * @param current 当前值，无法识别时保留
 * @returns 阅读要求
 */
function toReadRequirement(value: unknown, current: ANNOUNCEMENT_READ_REQUIREMENT): ANNOUNCEMENT_READ_REQUIREMENT {
  return isEnumValue(ANNOUNCEMENT_READ_REQUIREMENT, value)
    ? value
    : current
}

/**
 * 记下本次是保存还是保存后发布，再触发表单校验和提交
 *
 * @param action 保存或保存后发布
 */
function handleSubmit(action: AnnouncementSaveAction) {
  pendingAction.value = action
  void form.handleSubmit()
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :description="contentOnly ? t('page.system.announcement.editPublishedHint') : undefined"
    width="lg"
    :loading="props.editor.submitting.value"
  >
    <div class="col gap-loose">
      <NoticeBar v-if="props.editor.editing.value?.publishError" as="p" role="alert" tone="destructive" variant="bordered">
        {{ t('page.system.announcement.publishFailed', { reason: props.editor.editing.value.publishError }) }}
      </NoticeBar>

      <FormSection :title="t('page.system.announcement.section.content')">
        <FormGrid>
          <form.Field name="title">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" class="md:col-span-2" :label="t('page.system.announcement.field.title')" required :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :maxlength="ANNOUNCEMENT_TITLE_MAX"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.announcement.field.title') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="sectionCode">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.section')">
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="sections.options.value"
                  clearable
                  @update:model-value="(v) => handleSectionChange(v == null ? '' : String(v))"
                />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="urgency">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.urgency')" required>
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="urgencyOptions"
                  search-mode="none"
                  @update:model-value="(v) => isEnumValue(MESSAGE_PRIORITY, v) && field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="publishDeptId">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.dept')">
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.editor.options.deptOptions.value"
                  clearable
                  :loading="props.editor.options.loading.value"
                  @update:model-value="(v) => field.handleChange(v == null ? '' : String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="summary">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" class="md:col-span-2" :label="t('page.system.announcement.field.summary')" :errors="fieldErrors(field)">
                <Textarea
                  v-bind="control"
                  :model-value="field.state.value"
                  rows="2"
                  :maxlength="ANNOUNCEMENT_SUMMARY_MAX"
                  :placeholder="t('page.system.announcement.field.summaryHint')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="content">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" class="md:col-span-2" :label="t('page.system.announcement.field.content')" required :errors="fieldErrors(field)">
                <RichTextEditor
                  content-class="min-h-44"
                  :model-value="field.state.value"
                  :control="control"
                  @update:model-value="(v) => field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="attachments">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" class="md:col-span-2" :label="t('page.system.announcement.field.attachments')" :errors="fieldErrors(field)">
                <template #after-label>
                  <LoadingButton
                    :id="`${formId}-${field.name}`"
                    variant="ghost"
                    size="sm"
                    :aria-invalid="fieldErrors(field).length > 0 ? true : undefined"
                    :loading="props.editor.uploading.value"
                    :disabled="field.state.value.length >= ANNOUNCEMENT_ATTACHMENT_MAX"
                    @click="openAttachmentDialog()"
                  >
                    <template #icon>
                      <Paperclip />
                    </template>
                    {{ t('page.system.announcement.addAttachment') }}
                  </LoadingButton>
                </template>
                <ul v-if="field.state.value.length > 0" class="row flex-wrap gap-tight">
                  <li v-for="item in field.state.value" :key="item.id" class="row-inline max-w-full gap-tight rounded-md border pl-tight text-sm">
                    <Paperclip class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span class="max-w-64 truncate" :class="!item.available && 'text-destructive line-through'" :title="item.name">{{ item.name }}</span>
                    <span v-if="!item.available" class="shrink-0 text-xs text-destructive">{{ t('page.system.announcement.attachmentUnavailable') }}</span>
                    <ActionIconButton :label="t('page.system.announcement.removeAttachment', { name: item.name })" @click="removeAttachment(item)">
                      <X class="size-3.5" aria-hidden="true" />
                    </ActionIconButton>
                  </li>
                </ul>
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <Collapsible v-if="contentOnly" class="rounded-md border">
        <CollapsibleTrigger as-child>
          <Button type="button" variant="ghost" class="group h-control-spacious w-full justify-start gap-tight px-base font-semibold">
            <ChevronRight class="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
            {{ t('page.system.announcement.publishedSettings') }}
            <span class="truncate text-caption-muted font-normal">{{ t('page.system.announcement.publishedSettingsHint') }}</span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <dl class="grid gap-tight border-t p-base text-sm md:grid-cols-[8rem_minmax(0,1fr)]">
            <template v-for="item in props.editor.publishedSummary.value" :key="item.label">
              <dt class="text-muted-foreground">
                {{ item.label }}
              </dt>
              <dd class="min-w-0 wrap-anywhere">
                {{ item.value }}
              </dd>
            </template>
          </dl>
        </CollapsibleContent>
      </Collapsible>

      <FormSection v-else :title="t('page.system.announcement.section.scope')">
        <div class="col gap-base">
          <form.Field name="receiverScope">
            <template #default="{ field }">
              <div
                :id="`${formId}-${field.name}`"
                tabindex="-1"
                :aria-invalid="fieldErrors(field).length > 0 ? true : undefined"
                :aria-describedby="fieldErrors(field).length > 0 ? `${formId}-${field.name}-error` : undefined"
                class="col gap-tight rounded-md focus-ring"
              >
                <p v-if="props.editor.options.publishScene.value == null" class="text-description-muted">
                  {{ t('common.loading') }}
                </p>
                <ReceiverRuleList
                  v-else
                  :rules="field.state.value"
                  :candidates="toSceneRuleCandidates(props.editor.options.publishScene.value, channelDict.label)"
                  :options="props.editor.options.receiverOptions.value"
                  :loading="props.editor.options.loading.value || contentOnly"
                  :types="ANNOUNCEMENT_RULE_TYPES"
                  :range-allowed="false"
                  @change="(v) => field.handleChange(v)"
                />
                <p v-if="fieldErrors(field)[0]" :id="`${formId}-${field.name}-error`" role="alert" class="text-xs text-destructive">
                  {{ fieldErrors(field)[0] }}
                </p>
              </div>
            </template>
          </form.Field>

          <form.Field name="lockReceiver">
            <template #default="{ field }">
              <LabeledCheckbox
                class="flex-wrap"
                :model-value="field.state.value"
                :disabled="contentOnly"
                @update:model-value="(v) => field.handleChange(v)"
              >
                {{ t('page.system.announcement.field.lockReceiver') }}
                <span class="text-caption-muted">{{ t('page.system.announcement.field.lockReceiverHint') }}</span>
              </LabeledCheckbox>
            </template>
          </form.Field>

          <div v-if="props.editor.targetTenants" class="col gap-base">
            <FormGrid>
              <form.Field name="targetTenantMode">
                <template #default="{ field }">
                  <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.target.tenants')">
                    <OptionSelect
                      v-bind="control"
                      :model-value="field.state.value"
                      :options="targetModeOptions"
                      search-mode="none"
                      :placeholder="t('page.system.announcement.target.none')"
                      :disabled="contentOnly"
                      @update:model-value="(v) => field.handleChange(toTargetMode(v))"
                    />
                  </FormField>
                </template>
              </form.Field>
              <form.Field v-if="values.targetTenantMode !== NO_TARGET" name="targetMemberType">
                <template #default="{ field }">
                  <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.target.members')">
                    <OptionSelect
                      v-bind="control"
                      :model-value="field.state.value"
                      :options="memberTypeOptions"
                      search-mode="none"
                      :disabled="contentOnly"
                      @update:model-value="(v) => isEnumValue(ANNOUNCEMENT_TARGET_MEMBER_TYPE, v) && field.handleChange(v)"
                    />
                  </FormField>
                </template>
              </form.Field>
            </FormGrid>
            <form.Field v-if="values.targetTenantMode === ANNOUNCEMENT_TARGET_TENANT_MODE.SPECIFIED" name="targetTenantIds">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.target.specified')" required :errors="fieldErrors(field)">
                  <OptionSelect
                    v-bind="control"
                    multiple
                    :model-value="field.state.value"
                    :options="props.editor.options.tenantOptions.value"
                    clearable
                    :loading="props.editor.options.loading.value"
                    :disabled="contentOnly"
                    @update:model-value="(v) => field.handleChange(v.map(String))"
                  />
                </FormField>
              </template>
            </form.Field>
          </div>
        </div>
      </FormSection>

      <FormSection :title="t('page.system.announcement.section.settings')">
        <div class="col gap-base">
          <FormGrid v-if="!contentOnly">
            <form.Field name="readRequirement">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.readRequirement')" required>
                  <OptionSelect
                    v-bind="control"
                    :model-value="field.state.value"
                    :options="readOptions"
                    search-mode="none"
                    :disabled="contentOnly"
                    @update:model-value="(v) => field.handleChange(toReadRequirement(v, field.state.value))"
                  />
                </FormField>
              </template>
            </form.Field>
            <form.Field v-if="deadlineVisible" name="receiptDeadline">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.receiptDeadline')">
                  <FormDateTimePicker
                    v-bind="control"
                    :model-value="field.state.value"
                    :disabled="contentOnly"
                    clearable
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>
          </FormGrid>

          <form.Field name="displayModes">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" :label="t('page.system.announcement.field.displayModes')">
                <div class="row flex-wrap gap-x-base gap-y-tight">
                  <LabeledCheckbox
                    :label="t('page.system.announcement.field.boardDefault')"
                    :model-value="true"
                    disabled
                  />
                  <LabeledCheckbox
                    v-for="mode in ANNOUNCEMENT_EXTRA_DISPLAY_MODES"
                    :key="mode"
                    :label="displayModeDict.label(mode)"
                    :model-value="field.state.value.includes(mode)"
                    @update:model-value="(v) => field.handleChange(toggle(field.state.value, mode, v))"
                  />
                  <form.Field name="top">
                    <template #default="{ field: topField }">
                      <LabeledCheckbox
                        :label="t('page.system.announcement.field.top')"
                        :model-value="topField.state.value"
                        @update:model-value="(v) => topField.handleChange(v)"
                      />
                    </template>
                  </form.Field>
                  <form.Field v-if="values.top" name="topUntil">
                    <template #default="{ field: untilField }">
                      <FormDateTimePicker
                        class="max-w-48"
                        clearable
                        :model-value="untilField.state.value"
                        :placeholder="t('page.system.announcement.field.topForever')"
                        :aria-label="t('page.system.announcement.field.topUntil')"
                        @update:model-value="(v) => untilField.handleChange(v)"
                      />
                    </template>
                  </form.Field>
                </div>
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="!contentOnly" name="notifyChannels">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" :label="t('page.system.announcement.field.notifyChannels')">
                <MessageChannelCheckboxes
                  :model-value="field.state.value"
                  :available="props.editor.options.publishChannels.value"
                  :unavailable-hint="t('page.system.announcement.field.notifyChannelsHint')"
                  :disabled="contentOnly"
                  @update:model-value="field.handleChange"
                />
              </FormField>
            </template>
          </form.Field>

          <FormGrid>
            <form.Field v-if="!contentOnly" name="scheduledAt">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.scheduledAt')">
                  <FormDateTimePicker
                    v-bind="control"
                    :model-value="field.state.value"
                    :placeholder="t('page.system.announcement.field.publishNow')"
                    :disabled="contentOnly"
                    clearable
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="expireAt">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.announcement.field.expireAt')">
                  <FormDateTimePicker
                    v-bind="control"
                    :model-value="field.state.value"
                    :placeholder="t('page.system.announcement.longTerm')"
                    clearable
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>
          </FormGrid>
        </div>
      </FormSection>
    </div>

    <template #footer>
      <Button variant="ghost" type="button" size="sm" @click="props.editor.handleCloseSheet()">
        {{ t('common.cancel') }}
      </Button>
      <LoadingButton
        size="sm"
        :variant="props.editor.publishable.value ? 'outline' : 'default'"
        :loading="props.editor.submitting.value && pendingAction === 'save'"
        :disabled="props.editor.submitting.value"
        @click="handleSubmit('save')"
      >
        {{ props.editor.publishable.value ? t('page.system.announcement.saveDraft') : t('common.save') }}
      </LoadingButton>
      <LoadingButton
        v-if="props.editor.publishable.value && authStore.hasPerm('sys:announcement:publish')"
        size="sm"
        :loading="props.editor.submitting.value && pendingAction === 'publish'"
        :disabled="props.editor.submitting.value"
        @click="handleSubmit('publish')"
      >
        {{ t('page.system.announcement.saveAndPublish') }}
      </LoadingButton>
    </template>
  </FormSheet>
</template>
