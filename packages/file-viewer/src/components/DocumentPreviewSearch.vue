<script setup lang="ts">
import type { createFileViewerTranslator, FileViewerPublicApi, FileViewerSearchState } from '@file-viewer/core'
import { ChevronDown, ChevronUp, Search, X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Input } from '@panova/ui/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { ref, useTemplateRef } from 'vue'

const props = defineProps<{
  /** 预览器的文档搜索接口 */
  api: FileViewerPublicApi
  /** 当前文档的搜索结果 */
  state: FileViewerSearchState
  /** 搜索控件的文案翻译函数 */
  translate: ReturnType<typeof createFileViewerTranslator>
  /** 文件加载完成前禁用搜索 */
  disabled: boolean
  /** 工具栏有空间时直接显示搜索框 */
  inline: boolean
}>()

/** 输入框中的搜索词 */
const query = ref<string | number>('')

/** 清除按钮将焦点还给输入框 */
const searchInput = useTemplateRef<InstanceType<typeof Input>>('searchInput')

/** 去掉首尾空白后查找，留空时清除结果 */
async function search() {
  const value = String(query.value).trim()

  if (value)
    await props.api.searchDocument(value)
  else
    await props.api.clearDocumentSearch()
}

/** 清除搜索词和匹配结果 */
function clearSearch() {
  query.value = ''
  searchInput.value?.focus()
  void props.api.clearDocumentSearch()
}
</script>

<template>
  <div part="document-search-area">
    <Popover :key="props.inline ? 'inline' : 'popover'">
      <PopoverTrigger v-if="!props.inline" as-child>
        <ActionIconButton :label="props.translate('toolbar.search')" :disabled="props.disabled" :tight="false" part="document-search-button">
          <Search size="1em" aria-hidden="true" />
        </ActionIconButton>
      </PopoverTrigger>
      <component
        :is="props.inline ? 'div' : PopoverContent"
        :align="props.inline ? undefined : 'end'"
        :aria-label="props.inline ? undefined : props.translate('toolbar.search')"
        :class="props.inline ? undefined : 'w-80 max-w-[var(--reka-popover-content-available-width)] bg-muted p-1 shadow-none focus-within:border-ring'"
      >
        <form role="search" :aria-label="props.translate('toolbar.search')" class="row min-w-0 gap-1" part="document-search-form" @submit.prevent="search">
          <Input
            ref="searchInput"
            v-model="query"
            :disabled="props.disabled"
            :aria-label="props.translate('toolbar.searchPlaceholder')"
            :placeholder="props.translate('toolbar.searchPlaceholder')"
            class="h-control flex-1 border-0 px-1 focus-visible:ring-0 dark:bg-transparent"
            part="document-search-input"
          />
          <ActionIconButton v-if="query" :label="props.translate('toolbar.searchClear')" part="document-search-button document-search-action" @click="clearSearch">
            <X size="1em" aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton :label="props.translate('toolbar.search')" :disabled="props.disabled || !String(query).trim()" part="document-search-button document-search-action" @click="search">
            <Search size="1em" aria-hidden="true" />
          </ActionIconButton>
          <span v-if="props.state.query" role="status" class="shrink-0 text-caption-muted" part="document-search-status">
            {{ props.state.total ? props.state.currentIndex + 1 : 0 }}/{{ props.state.total }}
          </span>
          <ActionIconButton :label="props.translate('toolbar.searchPrevious')" :disabled="!props.state.total" class="enabled:cursor-pointer" part="document-search-button document-search-action" @click="props.api.previousSearchResult()">
            <ChevronUp size="1em" aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton :label="props.translate('toolbar.searchNext')" :disabled="!props.state.total" class="enabled:cursor-pointer" part="document-search-button document-search-action" @click="props.api.nextSearchResult()">
            <ChevronDown size="1em" aria-hidden="true" />
          </ActionIconButton>
        </form>
      </component>
    </Popover>
  </div>
</template>
