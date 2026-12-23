<script setup lang="ts">
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import LogContextView from './LogContextView.vue'

// 日志详情在摘要和可选上下文之间切换，重新打开时回到摘要
defineOptions({ name: 'LogDetailTabs' })

/** 打开状态用于重置页签，上下文为空时隐藏对应页签 */
const props = defineProps<{
  /** 详情弹层当前是否打开 */
  open: boolean
  /** 日志保存的上下文 JSON，空对象不显示页签 */
  context?: Nullable<string>
}>()

const { t } = useI18n()

/** 当前详情页签，关闭或上下文消失时回到摘要 */
const pane = ref('summary')

/** 空串和空对象都不展示上下文页签 */
const hasContext = computed(() => props.context != null && props.context !== '' && props.context !== '{}')

watch(() => props.open, (open) => {
  if (!open)
    pane.value = 'summary'
})

watch(hasContext, (visible) => {
  if (!visible && pane.value === 'context')
    pane.value = 'summary'
})
</script>

<template>
  <Tabs v-model="pane" class="col gap-base">
    <TabsList class="tabs-list-compact self-start">
      <TabsTrigger value="summary" class="tabs-trigger-compact">
        {{ t('page.log.summary') }}
      </TabsTrigger>
      <TabsTrigger v-if="hasContext" value="context" class="tabs-trigger-compact">
        {{ t('page.log.context') }}
      </TabsTrigger>
    </TabsList>
    <TabsContent value="summary" class="mt-0 col gap-loose">
      <slot />
    </TabsContent>
    <TabsContent v-if="hasContext" value="context" class="mt-0">
      <LogContextView :raw="props.context" />
    </TabsContent>
  </Tabs>
</template>
