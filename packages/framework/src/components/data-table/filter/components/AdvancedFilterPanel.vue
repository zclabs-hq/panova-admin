<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AdvancedFilterEditorContext, AdvancedFilterTerms } from '../types'
import { cn } from '@panova/ui/lib/cn'
import { nextTick, toRef, watch } from 'vue'
import { provideAdvancedFilterEditor } from '../composables/useAdvancedFilterEditor'
import AdvancedFilterGroup from './AdvancedFilterGroup.vue'

// 高级筛选面板，只渲染根分组
defineOptions({ name: 'AdvancedFilterPanel' })

const props = defineProps<{
  /** 当前表格高级筛选状态 */
  ctx: AdvancedFilterEditorContext
  /** 替换分组标题和未填值提示，未传时使用表格筛选的用语 */
  terms?: AdvancedFilterTerms
  /** 附加到面板的样式类，可覆盖默认高度限制 */
  class?: HTMLAttributes['class']
}>()

/** 面板顶部的附加操作插槽 */
defineSlots<{
  /** 高级筛选顶部右侧操作区 */
  actions?: () => unknown
}>()

// 分组和规则递归嵌套，编辑状态和用语从这里交给它们，不再逐层传递
provideAdvancedFilterEditor({
  ctx: props.ctx,
  terms: toRef(() => props.terms),
})

/** 校验失败后定位到第一处错误 */
watch(
  () => props.ctx.validationFocusKey.value,
  async (key) => {
    if (key == null) {
      return
    }
    await nextTick()

    const target = document.getElementById(`advanced-filter-${key}`)

    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    target?.querySelector<HTMLElement>('button, input, [tabindex="0"]')?.focus()
    props.ctx.clearValidationFocus()
  },
)
</script>

<template>
  <div :class="cn('max-h-[min(40vh,20rem)] overflow-y-auto rounded-md border p-tight', props.class)">
    <AdvancedFilterGroup :group="props.ctx.draft.value" :depth="1" root>
      <template #actions>
        <slot name="actions" />
      </template>
    </AdvancedFilterGroup>
  </div>
</template>
