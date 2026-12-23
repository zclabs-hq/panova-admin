<script setup lang="ts">
import type { OperationAttachmentFile } from '@panova/framework/service/api'
import { FileText } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 附件类操作的文件清单，每个文件一枚标签；删除的文件加删除线，超出条数时收成“+N”，点击展开
defineOptions({ name: 'OperationAttachmentFiles' })

const props = withDefaults(defineProps<{
  /** 文件清单 */
  files: OperationAttachmentFile[]
  /** 收起时最多显示的文件数；不传时全部显示 */
  limit?: number
  /** 是否为删除附件，文件名加删除线 */
  removed?: boolean
}>(), {
  limit: undefined,
  removed: false,
})

const { t } = useI18n()

/** 是否已展开全部文件 */
const { state: expanded, setTrue: expand } = useBoolean()

/** 当前显示的文件 */
const visible = computed(() => expanded.value || props.limit == null
  ? props.files
  : props.files.slice(0, props.limit))

/** 收起的文件数 */
const hiddenCount = computed(() => props.files.length - visible.value.length)
</script>

<template>
  <ul class="row flex-wrap gap-tight">
    <li
      v-for="(file, index) in visible"
      :key="`${file.id}-${index}`"
      class="row-inline h-control-tight max-w-full min-w-0 gap-1 rounded-md border px-tight text-xs"
    >
      <FileText class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span :class="cn('truncate', props.removed && 'text-muted-foreground line-through')" :title="file.name">{{ file.name }}</span>
    </li>
    <li v-if="hiddenCount > 0">
      <Button
        variant="outline"
        size="sm"
        class="h-control-tight px-tight text-xs font-normal text-muted-foreground"
        :aria-label="t('page.operationLog.moreFiles', { count: hiddenCount })"
        @click="expand"
      >
        {{ t('page.operationLog.moreFiles', { count: hiddenCount }) }}
      </Button>
    </li>
  </ul>
</template>
