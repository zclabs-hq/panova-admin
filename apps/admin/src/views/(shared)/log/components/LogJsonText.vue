<script setup lang="ts">
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatLogJsonDisplay } from '../shared/parse-json-text'

// 展示日志 JSON；合法内容缩进排版；只有语法错误才退回原文
defineOptions({ name: 'LogJsonText' })

const props = withDefaults(defineProps<{
  /** 待展示或检查的日志原文 */
  raw?: Nullable<string>
  /** 无内容时使用的提示文案 */
  emptyText?: string
}>(), {
  raw: '',
  emptyText: '',
})

const { t } = useI18n()

/** 展示文本及是否因语法错误退回原文 */
const inspected = computed(() => formatLogJsonDisplay(props.raw))

/** 空内容用占位文案，其余使用格式化结果或原文 */
const display = computed(() => {
  if (inspected.value.kind === 'empty') {
    return props.emptyText || EMPTY_VALUE_PLACEHOLDER
  }
  return inspected.value.text
})

/** 只有无法解析的 JSON 才提示原因 */
const hint = computed(() => {
  if (inspected.value.reason === 'invalid') {
    return t('page.log.jsonParseFailed')
  }
  return ''
})
</script>

<template>
  <div class="col min-w-0 gap-tight">
    <p
      v-if="hint"
      class="text-caption-muted"
    >
      {{ hint }}
    </p>
    <pre class="max-h-80 overflow-auto rounded-md bg-muted/40 p-base text-xs break-all whitespace-pre-wrap">{{ display }}</pre>
  </div>
</template>
