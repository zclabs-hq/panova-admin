<script setup lang="ts">
import type { OperationFieldChangeResult } from '@panova/framework/service/api'
import type { OperationLogField } from '../definition'
import { ArrowRight } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOperationFieldDisplay } from '../composables/useOperationFieldDisplay'

// 一次操作修改的字段，浅底色块里每项一行：旧值划掉，箭头后是新值和差额；超出条数时收成“+N 项”，点击展开
defineOptions({ name: 'OperationFieldChanges' })

const props = defineProps<{
  /** 修改的字段 */
  changes: OperationFieldChangeResult[]
  /** 页面声明的字段 */
  fields: Record<string, OperationLogField>
  /** 收起时最多显示的字段数；不传时全部显示 */
  limit?: number
}>()

const { t } = useI18n()

/** 字段名称和取值的展示转换 */
const { describe } = useOperationFieldDisplay(() => props.fields)

/** 是否已展开全部字段 */
const { state: expanded, setTrue: expand } = useBoolean()

/** 全部字段的展示内容 */
const visible = computed(() => {
  const changes = expanded.value || props.limit == null
    ? props.changes
    : props.changes.slice(0, props.limit)

  return changes.map(change => describe(change))
})

/** 折叠时尚未展示的变更数 */
const hiddenCount = computed(() => props.changes.length - visible.value.length)
</script>

<template>
  <dl class="col rounded-md bg-muted/50 px-tight text-sm">
    <!-- 创建只显示新值，删除显示删除前的值，修改显示前后值和差额 -->
    <div v-for="view in visible" :key="view.field" class="flex items-start gap-tight border-t divider-soft py-tight first:border-t-0">
      <dt class="w-16 shrink-0 text-muted-foreground">
        {{ view.label }}
      </dt>
      <dd v-if="view.mode === 'set'" class="min-w-0 flex-1 break-words">
        {{ view.after }}
      </dd>
      <dd v-else-if="view.mode === 'remove'" class="min-w-0 flex-1 break-words text-muted-foreground line-through">
        {{ view.before }}
      </dd>
      <dd v-else class="row min-w-0 flex-1 flex-wrap gap-1">
        <span class="break-words text-muted-foreground line-through">{{ view.before }}</span>
        <ArrowRight class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span v-if="view.insertion" class="break-words whitespace-pre-wrap">{{ view.insertion.prefix }}<mark class="rounded-sm bg-primary/10 text-primary">{{ view.insertion.inserted }}</mark>{{ view.insertion.suffix }}</span>
        <span v-else class="break-words">{{ view.after }}</span>
        <span v-if="view.delta" :class="cn(BADGE_BASE_CLASS, 'rounded-full bg-muted text-muted-foreground')">{{ view.delta }}</span>
      </dd>
    </div>
    <div v-if="hiddenCount > 0" class="border-t divider-soft py-tight">
      <Button variant="link" size="sm" class="h-auto p-0 align-baseline text-xs font-normal" @click="expand">
        {{ t('page.operationLog.moreFields', { count: hiddenCount }) }}
      </Button>
    </div>
  </dl>
</template>
