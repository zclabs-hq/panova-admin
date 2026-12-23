<script setup lang="ts">
import type { Editor, JSONContent, RichTextMode, RichTextPreset } from '@panova/rich-text'
import { RichTextEditor } from '@panova/rich-text'
import { computed, ref } from 'vue'
import {
  editorHtmlToTemplate,
  htmlToEditorHtml,
  plainToDocument,
  TemplateTableVariable,
  TemplateVariable,
} from '../shared/template-editor'

// 模板编辑器：在通用编辑器上加变量节点，保存时变量写回 {{变量名}} 占位符
defineOptions({ name: 'MessageTemplateEditor' })

const props = withDefaults(defineProps<Props>(), {
  preset: 'full',
  document: undefined,
  control: () => ({}),
  fill: false,
  counter: '',
  counterInvalid: false,
  readonly: false,
})

const emit = defineEmits<{
  /** 序列化后的模板文本或 HTML */
  'update:modelValue': [value: string]
  /** 富文本的编辑器文档，保存后用于继续编辑 */
  'update:document': [value: JSONContent]
  /** 获得焦点，内容面板据此决定变量插入位置 */
  'focus': []
}>()

interface Props {
  /** 编辑器形态 */
  mode: RichTextMode
  /** 富文本可用格式 */
  preset?: RichTextPreset
  /** 模板文本，富文本为 HTML */
  modelValue: string
  /** 富文本已保存的编辑器文档，优先于 HTML 回显 */
  document?: JSONContent
  /** 由变量名取显示名称 */
  label: (name: string) => string
  /** 表格类型的变量名，富文本回显时识别独占段落的表格变量 */
  tableNames: Set<string>
  /** FormField 提供的 id 和无障碍属性 */
  control?: Record<string, string | boolean | undefined>
  /** 占满内容面板剩余高度 */
  fill?: boolean
  /** 输入框内显示的字数 */
  counter?: string
  /** 字数超出上限 */
  counterInvalid?: boolean
  /** 只读，租户查看平台模板时使用 */
  readonly?: boolean
}

/** 通用编辑器实例 */
const editorRef = ref<Nullable<{ editor: Editor | undefined }>>(null)

/** 变量节点；富文本另有独占一块的表格变量 */
const extensions = computed(() => props.mode === 'rich'
  ? [
      TemplateVariable.configure({ label: props.label }),
      TemplateTableVariable.configure({ label: props.label }),
    ]
  : [
      TemplateVariable.configure({ label: props.label }),
    ])

/**
 * 模板文本转为编辑器内容：纯文本拆出变量节点，富文本优先使用保存的文档
 *
 * @param value 模板文本
 * @param document 富文本已保存的编辑器文档
 * @returns 编辑器内容
 */
function parse(value: string, document?: JSONContent) {
  if (props.mode !== 'rich') {
    return plainToDocument(value)
  }
  return document ?? htmlToEditorHtml(value, props.tableNames)
}

/**
 * 编辑器内容转为模板：纯文本每段一行，富文本把变量节点写回占位符
 *
 * @param editor 编辑器
 * @returns 模板文本
 */
function serialize(editor: Editor) {
  return props.mode === 'rich'
    ? editorHtmlToTemplate(editor.getHTML())
    : editor.getText({ blockSeparator: '\n' })
}

/**
 * 在光标处插入变量；表格变量在富文本中独占一块
 *
 * @param name 变量名
 * @param table 是否为表格变量
 */
function insertVariable(name: string, table: boolean) {
  const editor = editorRef.value?.editor

  if (!editor) {
    return
  }

  const type = table && props.mode === 'rich'
    ? TemplateTableVariable.name
    : TemplateVariable.name

  editor.chain().focus().insertContent({
    type,
    attrs: { name },
  }).run()
}

defineExpose({ insertVariable })
</script>

<template>
  <RichTextEditor
    ref="editorRef"
    class="message-template-editor"
    :fill="props.fill"
    :counter="props.counter"
    :counter-invalid="props.counterInvalid"
    :mode="props.mode"
    :preset="props.preset"
    :model-value="props.modelValue"
    :document="props.document"
    :extensions="extensions"
    :parse="parse"
    :serialize="serialize"
    :control="props.control"
    :readonly="props.readonly"
    @update:model-value="(value) => emit('update:modelValue', value)"
    @update:document="(value) => emit('update:document', value)"
    @focus="emit('focus')"
  />
</template>

<style scoped>
/* 变量在编辑器里显示为不可拆分的标签 */
.message-template-editor :deep(.message-template-variable) {
  display: inline-block;
  margin: 0 0.125rem;
  padding: 0 0.375rem;
  border-radius: 0.25rem;
  background-color: color-mix(in oklab, var(--primary) 12%, transparent);
  color: var(--primary);
  font-size: 0.85em;
  line-height: 1.6;
  white-space: nowrap;
}

/* 表格变量独占一块，用虚线框提示发送时会替换为表格 */
.message-template-editor :deep(.message-template-table) {
  margin: 0.5rem 0;
  padding: 0.75rem;
  border: 1px dashed color-mix(in oklab, var(--primary) 60%, transparent);
  border-radius: 0.375rem;
  background-color: color-mix(in oklab, var(--primary) 6%, transparent);
  color: var(--primary);
  text-align: center;
}
</style>
