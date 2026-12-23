<script setup lang="ts">
import type { AnyExtension, Content, Editor, JSONContent } from '@tiptap/core'
import type { HTMLAttributes } from 'vue'
import type { RichTextMode, RichTextPreset } from '../utils/editor'
import { cn } from '@panova/ui/lib/cn'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { watch } from 'vue'
import { createBaseExtensions, plainTextToDocument } from '../utils/editor'
import RichTextToolbar from './RichTextToolbar.vue'

// 通用富文本编辑器：富文本带工具栏，单行和多行纯文本只能输入文字；只读时隐藏工具栏、只能选中复制；变量等自定义节点由调用方通过 extensions、parse、serialize 接入
defineOptions({ name: 'RichTextEditor' })

const props = withDefaults(defineProps<Props>(), {
  mode: 'rich',
  preset: 'full',
  document: undefined,
  extensions: () => [],
  parse: undefined,
  serialize: undefined,
  control: () => ({}),
  contentClass: '',
  class: '',
  fill: false,
  counter: '',
  counterInvalid: false,
  readonly: false,
})

const emit = defineEmits<{
  /** 序列化后的文本或 HTML */
  'update:modelValue': [value: string]
  /** 富文本的编辑器文档，保存后可用于继续编辑 */
  'update:document': [value: JSONContent]
  /** 获得焦点 */
  'focus': []
}>()

interface Props {
  /** 编辑器形态，默认富文本 */
  mode?: RichTextMode
  /** 富文本可用格式，默认 full */
  preset?: RichTextPreset
  /** 内容：富文本为 HTML，纯文本为每段一行的文字 */
  modelValue: string
  /** 已保存的编辑器文档，加载内容时优先于 HTML */
  document?: JSONContent
  /** 追加在基础扩展后面的扩展，例如变量节点 */
  extensions?: AnyExtension[]
  /** 把 modelValue 转为编辑器内容；不传时富文本直接使用 HTML，纯文本每行一个段落 */
  parse?: (value: string, document?: JSONContent) => Content
  /** 把编辑器内容转为 modelValue；不传时富文本输出 HTML，纯文本按段落换行输出 */
  serialize?: (editor: Editor) => string
  /** FormField 提供的 id 和无障碍属性 */
  control?: Record<string, string | boolean | undefined>
  /** 编辑区的额外样式类，例如最小高度 */
  contentClass?: string
  /** 外框的额外样式类 */
  class?: HTMLAttributes['class']
  /** 在纵向排列的父容器中占满剩余高度，编辑区随之拉高 */
  fill?: boolean
  /** 显示在输入框内右下角的字数，单行时在右侧 */
  counter?: string
  /** 字数超出上限时标红 */
  counterInvalid?: boolean
  /** 只读，内容不能修改 */
  readonly?: boolean
}

/** 各形态编辑区的默认最小高度 */
const MIN_HEIGHT_CLASS: Record<RichTextMode, string> = { line: '', text: 'min-h-18', rich: 'min-h-60' }

/** 编辑区最小高度，basic 格式内容短，矮一些 */
const minHeightClass = props.mode === 'rich' && props.preset === 'basic'
  ? 'min-h-32'
  : MIN_HEIGHT_CLASS[props.mode]

/** 最近一次发出的值，外部回写相同值时不重置内容，避免光标跳动 */
let lastEmitted = props.modelValue

/**
 * 编辑器内容转为 modelValue
 *
 * @param editor 编辑器
 * @returns 文本或 HTML
 */
function serializeContent(editor: Editor) {
  if (props.serialize) {
    return props.serialize(editor)
  }
  return props.mode === 'rich'
    ? editor.getHTML()
    : editor.getText({ blockSeparator: '\n' })
}

/**
 * modelValue 转为编辑器内容
 *
 * @param value 文本或 HTML
 * @param document 富文本已保存的编辑器文档
 * @returns 编辑器内容
 */
function parseContent(value: string, document?: JSONContent): Content {
  if (props.parse) {
    return props.parse(value, document)
  }
  return props.mode === 'rich'
    ? (document ?? value)
    : plainTextToDocument(value)
}

/** Tiptap 编辑器 */
const editor = useEditor({
  content: parseContent(props.modelValue, props.document),
  editable: !props.readonly,
  extensions: [
    ...createBaseExtensions(props.mode, props.preset),
    ...props.extensions,
  ],
  editorProps: {
    attributes: {
      ...Object.fromEntries(Object.entries(props.control).filter(([, value]) => value != null).map(([key, value]) => [
        key,
        String(value),
      ])),
      'role': 'textbox',
      'aria-multiline': String(props.mode !== 'line'),
      'aria-readonly': String(props.readonly),
      'class': cn('rich-text-content leading-6 outline-none', minHeightClass, props.fill && 'flex-1', props.contentClass),
    },
  },
  onUpdate: ({ editor: current }) => {
    lastEmitted = serializeContent(current)
    emit('update:modelValue', lastEmitted)
    if (props.mode === 'rich') {
      emit('update:document', current.getJSON())
    }
  },
  onFocus: () => emit('focus'),
})

// 外部替换内容（例如重新打开抽屉）时重置编辑器；自身输入回写的值跳过
watch(() => props.modelValue, (value) => {
  if (value === lastEmitted || !editor.value) {
    return
  }
  lastEmitted = value
  editor.value.commands.setContent(parseContent(value, props.document), { emitUpdate: false })
})

// 切换只读时同步编辑状态，不触发内容更新
watch(() => props.readonly, (readonly) => {
  editor.value?.setEditable(!readonly, false)
})

// 校验结果变化时同步错误标记
watch(() => props.control['aria-invalid'], (invalid) => {
  editor.value?.view.dom.toggleAttribute('aria-invalid', invalid === true)
})

defineExpose({ editor })
</script>

<template>
  <div
    data-form-control
    :class="cn(
      'rich-text-editor col rounded-md border border-input bg-transparent text-sm transition-[color,box-shadow] dark:bg-input/30',
      'focus-within:border-ring focus-within:ring-[2px] focus-within:ring-ring/50',
      props.control['aria-invalid'] && 'border-destructive ring-[2px] ring-destructive/20 dark:ring-destructive/40',
      props.fill && 'min-h-0 flex-1',
      props.class,
    )"
  >
    <RichTextToolbar v-if="props.mode === 'rich' && !props.readonly && editor" :editor="editor" />
    <div :class="cn('min-w-0', props.mode === 'line' ? 'row' : 'col', props.fill && 'min-h-0 flex-1')">
      <EditorContent
        :editor="editor"
        :class="cn('min-w-0 px-tight py-1', props.mode === 'line' && 'flex-1', props.fill && 'col scroll-y-fill')"
      />
      <span
        v-if="props.counter"
        :class="cn(
          'pointer-events-none shrink-0 text-xs',
          props.counterInvalid ? 'text-destructive' : 'text-muted-foreground',
          props.mode === 'line' ? 'pr-tight' : 'self-end px-tight pb-1',
        )"
      >
        {{ props.counter }}
      </span>
    </div>
  </div>
</template>

<style scoped>
/* 编辑区内容样式：Tailwind 预设清掉了列表、标题和表格的默认样式，这里按邮件实际效果补回 */
.rich-text-editor :deep(.rich-text-content) {
  white-space: pre-wrap;
  word-break: break-word;
}

.rich-text-editor :deep(.rich-text-content p + p) {
  margin-top: 0.25rem;
}

.rich-text-editor :deep(.rich-text-content h2) {
  margin: 0.5rem 0 0.25rem;
  font-size: 1.125rem;
  font-weight: var(--font-weight-semibold);
}

.rich-text-editor :deep(.rich-text-content h3) {
  margin: 0.5rem 0 0.25rem;
  font-size: 1rem;
  font-weight: var(--font-weight-semibold);
}

.rich-text-editor :deep(.rich-text-content ul) {
  padding-left: 1.25rem;
  list-style: disc;
}

.rich-text-editor :deep(.rich-text-content ol) {
  padding-left: 1.25rem;
  list-style: decimal;
}

.rich-text-editor :deep(.rich-text-content blockquote) {
  padding-left: 0.75rem;
  border-left: 3px solid var(--border);
  color: var(--muted-foreground);
}

.rich-text-editor :deep(.rich-text-content a) {
  color: var(--primary);
  text-decoration: underline;
}

.rich-text-editor :deep(.rich-text-content img) {
  max-width: 100%;
}

.rich-text-editor :deep(.rich-text-content table) {
  margin: 0.5rem 0;
  border-collapse: collapse;
}

.rich-text-editor :deep(.rich-text-content th),
.rich-text-editor :deep(.rich-text-content td) {
  min-width: 4rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid var(--border);
  vertical-align: top;
}

.rich-text-editor :deep(.rich-text-content th) {
  background-color: var(--muted);
  font-weight: var(--font-weight-semibold);
}

.rich-text-editor :deep(.rich-text-content .selectedCell) {
  background-color: color-mix(in oklab, var(--primary) 12%, transparent);
}

.rich-text-editor :deep(.ProseMirror-selectednode) {
  outline: 2px solid var(--ring);
}
</style>
