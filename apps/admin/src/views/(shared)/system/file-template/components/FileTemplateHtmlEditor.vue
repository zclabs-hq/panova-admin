<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { FormField } from '@panova/framework/components/form'
import { Textarea } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'

// 单据 HTML 正文直接按源码保存，工具栏在光标位置插入 Handlebars 标记
defineOptions({ name: 'FileTemplateHtmlEditor' })

const props = defineProps<{
  /** 正文在表单中的标识 */
  id: string
  /** 自定义页眉或页脚的源码标题 */
  label?: string
  /** 正文校验错误 */
  errors: string[]
  /** 当前业务可用的字段 */
  fields: SelectOption<string>[]
  /** 可重复的集合路径 */
  repeats: string[]
}>()

const emit = defineEmits<{
  /** 正文输入框失去焦点 */
  blur: []
}>()

/** 原始 HTML 正文 */
const html = defineModel<string>({ required: true })

const { t } = useI18n()

/** 按需加载格式化器，同一次格式化只处理点击时的草稿 */
const { state: formatting, setTrue: startFormat, setFalse: stopFormat } = useBoolean()

/** 可重复集合路径选项 */
const repeatOptions = computed<SelectOption<string>[]>(() => props.repeats.map(value => ({ value, label: value })))

/** 整理 HTML 源码，加载期间已有新输入时保留新内容 */
async function formatHtml() {
  const source = html.value

  startFormat()
  try {
    // 1. 按需加载 Prettier 及 HTML 解析插件并格式化源码
    const [{ format }, plugin] = await Promise.all([import('prettier/standalone'), import('prettier/plugins/html')])

    const formatted = await format(source, {
      parser: 'html',
      plugins: [plugin],
      embeddedLanguageFormatting: 'off',
    })

    // 2. 仅在格式化期间源码未被继续修改时写回结果
    if (html.value === source)
      html.value = formatted
  }
  catch {
    toast.error(t('page.system.fileTemplate.editor.formatFailed'))
  }
  finally {
    stopFormat()
  }
}

/**
 * 字段替换当前选区，条件块和重复块包住选区并将光标留在块内
 * @param path 字段或集合路径
 * @param block 区段类型，插入单个字段时省略
 */
async function insert(path: unknown, block?: 'if' | 'each') {
  const input = document.getElementById(props.id)

  if (!(input instanceof HTMLTextAreaElement) || typeof path !== 'string' || !path)
    return

  // 1. 读取文本框当前选区并拼装变量或块级标签首尾
  const { selectionStart: start, selectionEnd: end, value } = input

  const opening = block
    ? `{{#${block} ${path}}}`
    : `{{${path}}}`

  const selected = block
    ? value.slice(start, end)
    : ''

  const closing = block
    ? `{{/${block}}}`
    : ''

  // 2. 写回模板内容并在下一次渲染后恢复焦点与选区
  html.value = value.slice(0, start) + opening + selected + closing + value.slice(end)
  await nextTick()
  input.focus()
  input.setSelectionRange(start + opening.length, start + opening.length + selected.length)
}
</script>

<template>
  <FormField :id="props.id" :label="props.label ?? t('page.system.fileTemplate.editor.source')" :errors="props.errors" required>
    <template #after-label>
      <div class="row min-w-0 flex-wrap justify-end gap-tight">
        <OptionSelect
          class="w-32"
          :aria-label="t('page.system.fileTemplate.editor.field')"
          :placeholder="t('page.system.fileTemplate.editor.field')"
          :options="props.fields"
          search-mode="local"
          @update:model-value="value => insert(value)"
        />
        <OptionSelect
          class="w-32"
          :aria-label="t('page.system.fileTemplate.editor.group')"
          :placeholder="t('page.system.fileTemplate.editor.group')"
          :options="props.fields"
          search-mode="local"
          @update:model-value="value => insert(value, 'if')"
        />
        <OptionSelect
          v-if="props.repeats.length"
          class="w-32"
          :aria-label="t('page.system.fileTemplate.editor.repeat')"
          :placeholder="t('page.system.fileTemplate.editor.repeat')"
          :options="repeatOptions"
          @update:model-value="value => insert(value, 'each')"
        />
        <LoadingButton type="button" size="sm" variant="ghost" :loading="formatting" :disabled="!html.trim()" @click="formatHtml">
          {{ t('page.system.fileTemplate.editor.format') }}
        </LoadingButton>
      </div>
    </template>
    <template #default="{ control }">
      <Textarea
        v-bind="control"
        v-model="html"
        :spellcheck="false"
        class="min-h-64 font-mono"
        @blur="emit('blur')"
      />
    </template>
  </FormField>
</template>
