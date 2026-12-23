<script setup lang="ts">
import type { MessageTemplateResult } from '@panova/framework/service/api'
import type { UseMessageTemplateEditorReturn } from '../composables/useMessageTemplateEditor'
import type { TemplateContentForm, TemplateContentIssue, TemplateForm } from '../shared/template-form'
import { Send } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormField, FormGrid, FormSection, FormSheet, LabeledCheckbox } from '@panova/framework/components/form'
import { sourceTagClass } from '@panova/framework/components/message'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNEL, MESSAGE_TEMPLATE_LOCALES } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { testChannelsOf } from '../composables/useMessageTemplateTest'
import {
  emptyContent,
  findMissingContents,
  isTemplateChanged,
  localeLabelKey,
  pickTemplateForm,
  savedTemplateId,
  TEMPLATE_CODE_MAX,
  TEMPLATE_CODE_PATTERN,
  TEMPLATE_NAME_MAX,
  TEMPLATE_REMARK_MAX,
  templateSmsAccount,
} from '../shared/template-form'
import MessageTemplateContentPanel from './MessageTemplateContentPanel.vue'
import MessageTemplatePreviewPane from './MessageTemplatePreviewPane.vue'
import MessageTemplateTestDialog from './MessageTemplateTestDialog.vue'

// 消息模板编辑抽屉，模板页和场景配置页共用
defineOptions({ name: 'MessageTemplateOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 模板编辑器状态 */
  editor: UseMessageTemplateEditorReturn
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 预览权限 */
const authStore = useAuthStore()

/** 编辑流程 */
const formAction = props.editor.form

/** 编辑中的模板详情，新建时为草稿 */
const template = props.editor.detail

/** 是否在新建模板 */
const creating = props.editor.creating

/** 后端预览 */
const preview = props.editor.preview

/** 是否有预览权限 */
const canPreview = computed(() => authStore.hasPerm('sys:message-template:preview'))

/** 是否有测试发送权限 */
const canTest = computed(() => authStore.hasPerm('sys:message-template:test'))

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 编辑中的表单 */
const form = ref<TemplateForm>({
  code: '',
  name: '',
  remark: '',
  locales: [],
  defaultLocale: '',
  channels: [],
  contents: {},
})

/** 当前渠道页签 */
const activeChannel = ref<MESSAGE_CHANNEL>(MESSAGE_CHANNEL.IN_APP)

/** 当前语言页签 */
const activeLocale = ref('')

/** 提交后才显示缺项，避免刚打开就满屏报错 */
const { state: submitted, setTrue: markSubmitted, setFalse: resetSubmitted } = useBoolean()

/**
 * 区分模板的键：已保存的按 ID，草稿按所属场景
 *
 * @param value 模板或草稿
 * @returns 键
 */
function templateKeyOf(value: Nullable<MessageTemplateResult>) {
  return savedTemplateId(value) ?? `draft:${value?.scenes[0]?.sceneCode ?? ''}`
}

// 打开抽屉或详情返回后用最新模板重置表单，关闭期间保留内容供动画使用；
// 测试前保存后详情会重新返回，同一模板或新建后转为编辑时保留当前页签，继续停在正在调整的位置
watch([
  () => formAction.open.value,
  template,
], ([opened, value], previous) => {
  if (!opened || !value) {
    return
  }

  const previousTemplate = previous?.[1]

  // 是否为同一模板保存后的刷新，或新建的模板保存后转为编辑
  const sameTemplate = previous?.[0] === true && previousTemplate != null
    && (templateKeyOf(previousTemplate) === templateKeyOf(value)
      || (savedTemplateId(previousTemplate) == null && previousTemplate.scenes[0]?.sceneCode === value.scenes[0]?.sceneCode))

  form.value = pickTemplateForm(value)
  if (!sameTemplate || !form.value.channels.includes(activeChannel.value)) {
    activeChannel.value = form.value.channels[0] ?? MESSAGE_CHANNEL.IN_APP
  }
  if (!sameTemplate || !form.value.locales.includes(activeLocale.value)) {
    activeLocale.value = form.value.defaultLocale
  }
  resetSubmitted()
  if (!sameTemplate) {
    preview.clear()
  }
}, { immediate: true })

/** 关联场景开启的渠道 */
const openChannels = computed(() => template.value?.channels ?? [])

/** 租户查看平台模板时只读 */
const readonly = computed(() => template.value?.readonly === true)

/** 编码未填写、超长或格式不对时的提示，只在新建时检查，提交后才显示 */
const codeError = computed(() => {
  const code = form.value.code.trim()

  if (!submitted.value || !creating.value) {
    return undefined
  }
  if (code === '') {
    return t('form.required')
  }
  if (code.length > TEMPLATE_CODE_MAX) {
    return t('form.maxLength', {
      label: t('page.system.messageTemplate.form.code'),
      max: TEMPLATE_CODE_MAX,
    })
  }
  return TEMPLATE_CODE_PATTERN.test(code)
    ? undefined
    : t('page.system.messageTemplate.form.codeInvalid')
})

/** 名称未填写或超长时的提示，提交后才显示 */
const nameError = computed(() => {
  const name = form.value.name.trim()

  if (!submitted.value) {
    return undefined
  }
  if (name === '') {
    return t('form.required')
  }
  return name.length > TEMPLATE_NAME_MAX
    ? t('form.maxLength', {
        label: t('page.system.messageTemplate.form.name'),
        max: TEMPLATE_NAME_MAX,
      })
    : undefined
})

/** 备注超长时的提示 */
const remarkError = computed(() => (form.value.remark.length > TEMPLATE_REMARK_MAX
  ? t('form.maxLength', {
      label: t('fields.remark'),
      max: TEMPLATE_REMARK_MAX,
    })
  : undefined))

/** 未填写的必填内容 */
const issues = computed(() => findMissingContents(form.value, openChannels.value))

/** 当前页签的内容 */
const activeContent = computed(() => form.value.contents[activeChannel.value]?.[activeLocale.value] ?? emptyContent())

/** 当前页签缺少的字段，提交后才显示 */
const activeMissing = computed<TemplateContentIssue['field'][]>(() => submitted.value
  ? issues.value.filter(item => item.channel === activeChannel.value && item.locale === activeLocale.value).map(item => item.field)
  : [])

/** 默认语言的选项，只能是已选语言 */
const defaultLocaleOptions = computed(() => form.value.locales.map(locale => ({
  value: locale,
  label: t(localeLabelKey(locale)),
})))

/** 关联场景的名称 */
const sceneNames = computed(() => (template.value?.scenes ?? formAction.row.value?.scenes ?? []).map(scene => scene.sceneName).join(t('common.listSeparator')))

/** 抽屉标题 */
const title = computed(() => (creating.value
  ? t('page.system.messageTemplate.createTitle')
  : t('page.system.messageTemplate.editTitle')))

/** 抽屉说明：新建时说明会关联到哪个场景，编辑时列出使用它的场景 */
const description = computed(() => {
  if (creating.value) {
    return t('page.system.messageTemplate.createDescription', { scene: sceneNames.value })
  }
  return sceneNames.value === ''
    ? t('page.system.messageTemplate.unlinkedDescription')
    : t('page.system.messageTemplate.sheetDescription', { scenes: sceneNames.value })
})

/** 短信账号：跟随关联场景的账号，没有场景开启短信时为空，不显示这一行 */
const smsAccount = computed(() => {
  const value = template.value

  if (!value || !form.value.channels.includes(MESSAGE_CHANNEL.SMS)) {
    return null
  }
  return templateSmsAccount(value) ?? null
})

/**
 * 页签上是否标出缺项
 *
 * @param channel 渠道
 * @param locale 语言，不传时看整个渠道
 * @returns 有缺项时返回 true
 */
function hasIssue(channel: MESSAGE_CHANNEL, locale?: string) {
  return submitted.value && issues.value.some(item => item.channel === channel && (locale == null || item.locale === locale))
}

/**
 * 勾选或取消语言；至少保留一种，默认语言被取消时改为剩下的第一种
 *
 * @param locale 语言
 * @param checked 是否勾选
 */
function toggleLocale(locale: string, checked: boolean) {
  const locales = MESSAGE_TEMPLATE_LOCALES.filter(item => item === locale
    ? checked
    : form.value.locales.includes(item))

  if (locales.length === 0) {
    return
  }
  form.value.locales = locales
  if (!locales.includes(form.value.defaultLocale)) {
    form.value.defaultLocale = locales[0]
  }
  if (!locales.includes(activeLocale.value)) {
    activeLocale.value = form.value.defaultLocale
  }
}

/**
 * 合并当前页签的内容修改
 *
 * @param patch 修改的字段
 */
function changeContent(patch: Partial<TemplateContentForm>) {
  const byLocale = form.value.contents[activeChannel.value] ?? {}

  byLocale[activeLocale.value] = {
    ...(byLocale[activeLocale.value] ?? emptyContent()),
    ...patch,
  }
  form.value.contents[activeChannel.value] = byLocale
}

// 打开抽屉、切换页签或修改内容后刷新预览；连续输入时只在停下后请求一次
watch(
  () => [
    formAction.open.value,
    template.value,
    activeChannel.value,
    activeLocale.value,
    activeContent.value.title,
    activeContent.value.body,
    activeContent.value.preview,
  ],
  () => {
    if (!formAction.open.value || !template.value || !canPreview.value || !activeLocale.value) {
      return
    }
    void preview.schedule({
      channel: activeChannel.value,
      locale: activeLocale.value,
      title: activeContent.value.title,
      body: activeContent.value.body,
      preview: activeContent.value.preview,
    })
  },
)

/** 是否有未保存的修改；新建的模板还没保存，始终视为有修改 */
const changed = computed(() => template.value != null && (creating.value || isTemplateChanged(form.value, template.value)))

/** 使用它的场景都没有开启可测试的渠道时不能测试；预置模板不是默认模板时不计入须覆盖的渠道，按各场景的渠道判断 */
const testClosed = computed(() => template.value != null && template.value.scenes.every(scene => testChannelsOf(scene).length === 0))

/** 测试按钮的悬停说明：渠道未开启时说明原因，有未保存修改时提示会先保存 */
const testHint = computed(() => {
  if (testClosed.value) {
    return t('page.system.messageTemplate.test.closedChannelHint')
  }
  return changed.value
    ? t('page.system.messageTemplate.test.saveAndTestHint')
    : undefined
})

/**
 * 检查编码、名称、备注和必填内容，内容有缺项时跳到第一处
 *
 * @returns 没有缺项时为 true
 */
function checkContents(): boolean {
  markSubmitted()
  if (codeError.value || nameError.value || remarkError.value) {
    return false
  }

  const firstIssue = issues.value[0]

  if (firstIssue) {
    activeChannel.value = firstIssue.channel
    activeLocale.value = firstIssue.locale
    return false
  }
  return true
}

/** 测试发送：有未保存的修改时先保存，抽屉保持打开，再用保存后的模板打开测试弹窗 */
async function handleTest() {
  /** 测试使用的已保存模板 */
  let saved = template.value

  const saveFirst = changed.value

  if (saveFirst) {
    saved = checkContents()
      ? await props.editor.saveForTest(form.value)
      : null
  }
  if (saved && savedTemplateId(saved) != null) {
    props.editor.test.handleOpenDialog(saved, saveFirst)
  }
}

/** 提交前检查编码、名称和必填内容，内容有缺项时跳到第一处 */
function handleSubmit() {
  if (!readonly.value && checkContents()) {
    void formAction.handleSubmit(form.value)
  }
}

/** 抽屉关闭时结束当前编辑 */
const open = computed({
  get: () => formAction.open.value,
  set: (v) => {
    if (!v) {
      formAction.handleCloseSheet()
    }
  },
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :description="description"
    width="2xl"
    :loading="formAction.submitting.value"
    :ok-disabled="template == null || readonly"
    @submit="handleSubmit"
  >
    <template v-if="readonly || template?.preset" #after-title>
      <span class="font-normal" :class="[BADGE_BASE_CLASS, sourceTagClass(false)]">
        {{ readonly ? t('page.system.messageTemplate.platformReadonly') : t('page.system.messageTemplate.presetBadge') }}
      </span>
    </template>
    <template v-if="canTest && template" #footer-before>
      <LoadingButton
        type="button"
        variant="outline"
        size="sm"
        :loading="props.editor.savingForTest.value"
        :disabled="testClosed || formAction.submitting.value"
        :title="testHint"
        @click="handleTest"
      >
        <template #icon>
          <Send aria-hidden="true" />
        </template>
        {{ changed ? t('page.system.messageTemplate.test.saveAndTest') : t('page.system.messageTemplate.test.title') }}
      </LoadingButton>
    </template>
    <LoadingState v-if="template == null" kind="form" :rows="6" :columns="2" />
    <div v-else class="col min-h-full gap-loose">
      <FormSection :title="t('page.system.messageTemplate.section.basic')">
        <FormGrid>
          <FormField
            :id="`${formId}-code`"
            v-slot="{ control }"
            :label="t('page.system.messageTemplate.form.code')"
            required
            :hint="creating ? t('page.system.messageTemplate.form.codeHint') : ''"
            :errors="codeError ? [codeError] : []"
          >
            <TextInput
              v-bind="control"
              :model-value="form.code"
              :maxlength="TEMPLATE_CODE_MAX"
              :disabled="!creating"
              :placeholder="t('fields.examplePlaceholder', { example: 'sales.order.approved' })"
              @update:model-value="(v) => form.code = String(v ?? '')"
            />
          </FormField>
          <FormField
            :id="`${formId}-name`"
            v-slot="{ control }"
            :label="t('page.system.messageTemplate.form.name')"
            required
            :errors="nameError ? [nameError] : []"
          >
            <TextInput
              v-bind="control"
              :model-value="form.name"
              :maxlength="TEMPLATE_NAME_MAX"
              :disabled="readonly"
              :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageTemplate.form.name') })"
              @update:model-value="(v) => form.name = String(v ?? '')"
            />
          </FormField>
          <FormField :id="`${formId}-locales`" :label="t('page.system.messageTemplate.form.locales')" required>
            <div class="row flex-wrap gap-x-base gap-y-tight" role="group" :aria-label="t('page.system.messageTemplate.form.locales')">
              <LabeledCheckbox
                v-for="locale in MESSAGE_TEMPLATE_LOCALES"
                :key="locale"
                :label="t(localeLabelKey(locale))"
                :model-value="form.locales.includes(locale)"
                :disabled="readonly || (form.locales.length === 1 && form.locales.includes(locale))"
                @update:model-value="(v) => toggleLocale(locale, v)"
              />
            </div>
          </FormField>
          <FormField
            :id="`${formId}-defaultLocale`"
            :label="t('page.system.messageTemplate.form.defaultLocale')"
            required
          >
            <SegmentedButtonGroup
              class="w-fit"
              :title="t('page.system.messageTemplate.form.defaultLocaleHint')"
              :model-value="form.defaultLocale"
              :options="defaultLocaleOptions"
              :disabled="readonly"
              @update:model-value="(v) => form.defaultLocale = v"
            />
          </FormField>
          <FormField
            :id="`${formId}-remark`"
            v-slot="{ control }"
            :label="t('fields.remark')"
            :errors="remarkError ? [remarkError] : []"
            class="md:col-span-2"
          >
            <TextInput
              v-bind="control"
              :model-value="form.remark"
              :disabled="readonly"
              :placeholder="t('fields.inputPlaceholder', { label: t('fields.remark') })"
              @update:model-value="(v) => form.remark = String(v ?? '')"
            />
          </FormField>
          <FormField
            v-if="smsAccount"
            :id="`${formId}-sms`"
            :label="t('page.system.messageTemplate.form.smsAccount')"
            :hint="t('page.system.messageTemplate.form.smsAccountHint')"
            class="md:col-span-2"
          >
            <span class="row h-control font-mono text-sm">{{ smsAccount }}</span>
          </FormField>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('page.system.messageTemplate.section.contents')" class="min-h-0 flex-1" content-class="min-h-0 flex-1">
        <p v-if="form.channels.length === 0" class="state-dashed-muted">
          {{ t('page.system.messageTemplate.noChannel') }}
        </p>
        <Tabs v-else v-model="activeChannel" class="col min-h-0 flex-1 gap-base">
          <div class="row flex-wrap gap-base">
            <TabsList class="tabs-list-compact" :aria-label="t('page.system.messageTemplate.channelTabs')">
              <TabsTrigger v-for="channel in form.channels" :key="channel" :value="channel" class="tabs-trigger-compact">
                {{ channelDict.label(channel) }}
                <span v-if="!openChannels.includes(channel)" class="text-caption-muted">
                  {{ t('page.system.messageTemplate.channelClosed') }}
                </span>
                <span v-if="hasIssue(channel)" class="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
              </TabsTrigger>
            </TabsList>
            <Tabs v-model="activeLocale">
              <TabsList class="tabs-list-compact" :aria-label="t('page.system.messageTemplate.localeTabs')">
                <TabsTrigger v-for="locale in form.locales" :key="locale" :value="locale" class="tabs-trigger-compact">
                  {{ t(localeLabelKey(locale)) }}
                  <span v-if="locale === form.defaultLocale" class="text-caption-muted">
                    {{ t('page.system.messageTemplate.defaultMark') }}
                  </span>
                  <span v-if="hasIssue(activeChannel, locale)" class="size-1.5 rounded-full bg-destructive" aria-hidden="true" />
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <TabsContent
            :value="activeChannel"
            :class="cn('mt-0 grid min-h-0 flex-1 gap-loose', 'lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]')"
          >
            <MessageTemplateContentPanel
              :key="`${activeChannel}-${activeLocale}`"
              :channel="activeChannel"
              :locale="activeLocale"
              :content="activeContent"
              :variables="template.variables ?? []"
              :missing="activeMissing"
              :readonly="readonly"
              @change="changeContent"
            />
            <MessageTemplatePreviewPane
              :channel="activeChannel"
              :locale="activeLocale"
              :preview="preview"
              :can-preview="canPreview"
            />
          </TabsContent>
        </Tabs>
      </FormSection>
    </div>

    <MessageTemplateTestDialog :test="props.editor.test" />
  </FormSheet>
</template>
