<script setup lang="ts">
import type { MessageTemplateVariableResult } from '@panova/framework/service/api'
import type { JSONContent } from '@panova/rich-text'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { EditorField, EditorFieldConfig, TemplateContentForm, TemplateContentIssue, TemplateParamRow } from '../shared/template-form'
import { Plus, Trash } from '@lucide/vue'
import { FormField, FormGrid } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNEL, MESSAGE_VARIABLE_TYPE, SMS_PROVIDER_FIELD_MAX } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { joinDisplayParts } from '@panova/utils/display'
import { createInstanceKeyMap } from '@panova/utils/object'
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { EDITOR_FIELDS, fieldLength, SMS_PROVIDER_PARAM_MAX } from '../shared/template-form'
import MessageTemplateEditor from './MessageTemplateEditor.vue'

// 一个渠道、一种语言的内容：变量栏、各字段编辑器和短信服务商配置；只读时只能查看
defineOptions({ name: 'MessageTemplateContentPanel' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 修改后的字段 */
  change: [patch: Partial<TemplateContentForm>]
}>()

interface Props {
  /** 渠道 */
  channel: MESSAGE_CHANNEL
  /** 语言 */
  locale: string
  /** 内容 */
  content: TemplateContentForm
  /** 可插入的变量 */
  variables: MessageTemplateVariableResult[]
  /** 提交时发现未填写的字段 */
  missing: TemplateContentIssue['field'][]
  /** 只读，租户查看平台模板时使用 */
  readonly?: boolean
}

/** 模板编辑器公开的方法 */
interface TemplateEditorExpose {
  insertVariable: (name: string, table: boolean) => void
}

const { t } = useI18n()

/** 变量类型字典 */
const variableTypeDict = useDict(DICT_TYPE.MESSAGE_VARIABLE_TYPE)

/** 变量栏提示中的区段写法，作为参数传入，避免花括号被当作翻译插值 */
const SECTION_EXAMPLES = {
  section: '{{#name}}…{{/name}}',
  inverted: '{{^name}}…{{/name}}',
}

/** 字段 id 前缀，同时挂载多个语言页签时不重名 */
const fieldId = useId()

/** 当前渠道的编辑器字段，带翻译后的名称 */
const editorFields = computed(() => EDITOR_FIELDS[props.channel].map(config => ({
  ...config,
  label: t(config.labelKey),
})))

/** 最近获得焦点的字段，变量插入到这里；默认是正文 */
const activeField = ref<EditorField>(props.channel === MESSAGE_CHANNEL.SMS
  ? 'preview'
  : 'body')

/** 各字段的编辑器实例 */
const editors = ref<Partial<Record<EditorField, TemplateEditorExpose>>>({})

/** 当前插入位置的配置 */
const activeConfig = computed(() => editorFields.value.find(item => item.field === activeField.value) ?? editorFields.value[0])

/** 场景变量排在前面，内置变量在后 */
const orderedVariables = computed(() => [
  ...props.variables.filter(item => !item.builtIn),
  ...props.variables.filter(item => item.builtIn),
])

/** 变量名到显示名称 */
const labels = computed(() => new Map(props.variables.map(item => [item.name, item.label || item.name])))

/** 表格类型的变量名 */
const tableNames = computed(() => new Set(props.variables.filter(item => item.type === MESSAGE_VARIABLE_TYPE.TABLE).map(item => item.name)))

/** 短信参数可以对应的变量，表格不能作为短信参数 */
const paramOptions = computed<SelectOption<string>[]>(() => props.variables
  .filter(item => item.type !== MESSAGE_VARIABLE_TYPE.TABLE)
  .map(item => ({
    value: item.name,
    label: item.label || item.name,
    hint: item.label && item.label !== item.name
      ? item.name
      : undefined,
  })))

/**
 * 变量名取显示名称，传给编辑器渲染变量节点
 *
 * @param name 变量名
 * @returns 显示名称
 */
function labelOf(name: string) {
  return labels.value.get(name) ?? name
}

/**
 * 变量按钮的悬停说明：占位符、类型和示例值
 *
 * @param variable 变量
 * @returns 说明文字
 */
function variableTitle(variable: MessageTemplateVariableResult) {
  const parts = [
    `{{${variable.name}}}`,
    variableTypeDict.label(variable.type),
  ]

  if (variable.sample) {
    parts.push(t('page.system.messageTemplate.variable.sample', { value: variable.sample }))
  }
  return joinDisplayParts(parts)
}

/**
 * 在当前字段插入变量
 *
 * @param variable 变量
 */
function insert(variable: MessageTemplateVariableResult) {
  editors.value[activeField.value]?.insertVariable(variable.name, variable.type === MESSAGE_VARIABLE_TYPE.TABLE)
}

/**
 * 记录编辑器实例
 *
 * @param field 字段
 * @param instance 编辑器组件
 */
function bindEditor(field: EditorField, instance: unknown) {
  if (instance) {
    // eslint-disable-next-line panova-source/no-type-assertion -- 函数式 ref 只拿到通用的组件实例，类型里没有 MessageTemplateEditor 通过 defineExpose 公开的方法
    editors.value[field] = instance as TemplateEditorExpose
  }
}

/**
 * 输入框内显示的字数和上限
 *
 * @param config 字段配置
 * @returns 字数文字，没有上限时为空
 */
function lengthCounter(config: EditorFieldConfig) {
  if (config.max == null) {
    return ''
  }
  return t('page.system.messageTemplate.field.length', {
    count: fieldLength(config, props.content[config.field]),
    max: config.max,
  })
}

/**
 * 字数是否超出上限
 *
 * @param config 字段配置
 * @returns 超出时为 true
 */
function isOverLength(config: EditorFieldConfig) {
  return config.max != null && fieldLength(config, props.content[config.field]) > config.max
}

/**
 * 未填写时的错误
 *
 * @param field 字段
 * @returns 错误文字
 */
function requiredError(field: TemplateContentIssue['field']) {
  return props.missing.includes(field)
    ? t('page.system.messageTemplate.field.required')
    : undefined
}

/** 为短信参数映射行保留稳定渲染键 */
const { keyOf: paramRowKey, carryKey: carryParamRowKey } = createInstanceKeyMap<TemplateParamRow>()

/**
 * 修改短信参数映射
 *
 * @param rows 新的参数行
 */
function changeParams(rows: TemplateParamRow[]) {
  emit('change', { paramMapping: rows })
}

/**
 * 修改一行短信参数
 *
 * @param index 行号
 * @param patch 修改的字段
 */
function updateParam(index: number, patch: Partial<TemplateParamRow>) {
  changeParams(props.content.paramMapping.map((row, i) => (i === index
    ? carryParamRowKey(row, {
        ...row,
        ...patch,
      })
    : row)))
}
</script>

<template>
  <div class="col min-h-0 gap-loose">
    <div class="col gap-tight">
      <span class="text-sm font-medium" :title="t(props.channel === MESSAGE_CHANNEL.EMAIL ? 'page.system.messageTemplate.variable.emailHint' : 'page.system.messageTemplate.variable.hint', SECTION_EXAMPLES)">
        {{ t('page.system.messageTemplate.variable.title') }}
      </span>
      <div class="row flex-wrap gap-tight">
        <Button
          v-for="variable in orderedVariables"
          :key="variable.name"
          type="button"
          variant="outline"
          size="sm"
          class="h-control-tight px-tight font-normal"
          :title="variableTitle(variable)"
          :disabled="props.readonly || (variable.type === MESSAGE_VARIABLE_TYPE.TABLE && !activeConfig?.allowTable)"
          @mousedown.prevent
          @click="insert(variable)"
        >
          {{ variable.label || variable.name }}
        </Button>
      </div>
    </div>

    <FormField
      v-for="config in editorFields"
      :id="`${fieldId}-${config.field}`"
      :key="config.field"
      v-slot="{ control }"
      :label="config.label"
      required
      :errors="requiredError(config.field)"
      :fill="config.field === 'body'"
    >
      <MessageTemplateEditor
        :ref="(instance) => bindEditor(config.field, instance)"
        :mode="config.mode"
        :preset="config.preset"
        :model-value="props.content[config.field]"
        :document="props.channel === MESSAGE_CHANNEL.EMAIL && config.field === 'body' ? props.content.editorDocument : undefined"
        :label="labelOf"
        :table-names="tableNames"
        :control="control"
        :fill="config.field === 'body'"
        :counter="lengthCounter(config)"
        :counter-invalid="isOverLength(config)"
        :readonly="props.readonly"
        @focus="activeField = config.field"
        @update:model-value="(v) => emit('change', { [config.field]: v })"
        @update:document="(v: JSONContent) => emit('change', { editorDocument: v })"
      />
    </FormField>

    <template v-if="props.channel === MESSAGE_CHANNEL.SMS">
      <FormGrid>
        <FormField
          :id="`${fieldId}-providerTemplateCode`"
          v-slot="{ control }"
          :label="t('page.system.messageTemplate.field.providerTemplateCode')"
          :hint="t('page.system.messageTemplate.field.providerHint')"
          :errors="requiredError('providerTemplateCode')"
        >
          <TextInput
            v-bind="control"
            :model-value="props.content.providerTemplateCode"
            :maxlength="SMS_PROVIDER_FIELD_MAX"
            :disabled="props.readonly"
            :placeholder="t('fields.examplePlaceholder', { example: 'SMS_123456' })"
            @update:model-value="(v) => emit('change', { providerTemplateCode: String(v) })"
          />
        </FormField>
        <FormField
          :id="`${fieldId}-signName`"
          v-slot="{ control }"
          :label="t('page.system.messageTemplate.field.signName')"
          :errors="requiredError('signName')"
        >
          <TextInput
            v-bind="control"
            :model-value="props.content.signName"
            :maxlength="SMS_PROVIDER_FIELD_MAX"
            :disabled="props.readonly"
            :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageTemplate.field.signName') })"
            @update:model-value="(v) => emit('change', { signName: String(v) })"
          />
        </FormField>
      </FormGrid>

      <div class="col gap-tight">
        <div class="row-between gap-tight">
          <span class="text-sm font-medium">{{ t('page.system.messageTemplate.field.paramMapping') }}</span>
          <Button v-if="!props.readonly" type="button" variant="ghost" size="sm" @click="changeParams([...props.content.paramMapping, { param: '', variable: '' }])">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.messageTemplate.field.addParam') }}
          </Button>
        </div>
        <p v-if="props.content.paramMapping.length === 0" class="state-dashed-muted">
          {{ t('page.system.messageTemplate.field.paramEmpty') }}
        </p>
        <div
          v-for="(row, index) in props.content.paramMapping"
          :key="paramRowKey(row)"
          class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-tight"
        >
          <TextInput
            :model-value="row.param"
            :maxlength="SMS_PROVIDER_PARAM_MAX"
            :disabled="props.readonly"
            :aria-label="t('page.system.messageTemplate.field.providerParam')"
            :placeholder="t('page.system.messageTemplate.field.providerParam')"
            @update:model-value="(v) => updateParam(index, { param: String(v) })"
          />
          <OptionSelect
            :model-value="row.variable"
            :options="paramOptions"
            clearable
            :disabled="props.readonly"
            :aria-label="t('page.system.messageTemplate.field.paramVariable')"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageTemplate.field.paramVariable') })"
            @update:model-value="(v) => updateParam(index, { variable: String(v ?? '') })"
          />
          <ActionIconButton
            v-if="!props.readonly"
            :label="t('common.delete')"
            :tight="false"
            variant="destructive"
            @click="changeParams(props.content.paramMapping.filter((_, i) => i !== index))"
          >
            <Trash aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>
    </template>
  </div>
</template>
