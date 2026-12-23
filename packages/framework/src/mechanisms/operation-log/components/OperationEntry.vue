<script setup lang="ts">
import type { OperationHistoryResult } from '@panova/framework/service/api'
import type { OperationLogField } from '../definition'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { isAttachmentOperation, OPERATION_TYPE } from '@panova/framework/enums'
import { formatDateTime, formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { attachmentFilesOf, isDirectChange, OPERATION_LOG_COLLAPSE_LIMIT } from '../shared/timeline'
import OperationAttachmentFiles from './OperationAttachmentFiles.vue'
import OperationDirectBadge from './OperationDirectBadge.vue'
import OperationFieldChanges from './OperationFieldChanges.vue'
import OperationTaskLink from './OperationTaskLink.vue'
import OperationTitle from './OperationTitle.vue'
import OperationTypeIcon from './OperationTypeIcon.vue'

// 抽屉时间线上的一条操作：左侧圆形节点和竖线，右侧描述、时分、原因，以及收起后的修改项或附件；悬停时可跳到完整日志
defineOptions({ name: 'OperationEntry' })

const props = withDefaults(defineProps<{
  /** 操作记录 */
  item: OperationHistoryResult
  /** 页面声明的字段 */
  fields: Record<string, OperationLogField>
  /** 当天最后一条，不画连到下一条的竖线 */
  last?: boolean
  /** 是否显示“在完整日志中查看” */
  canOpenFull?: boolean
}>(), {
  last: false,
  canOpenFull: false,
})

const emit = defineEmits<{
  /** 在完整日志中查看这条操作 */
  openFull: []
}>()

const { t } = useI18n()

/** 创建时的内容是否已展开 */
const { state: createdOpen, toggle: toggleCreated } = useBoolean()

/** 是否为未经系统的直接修改 */
const direct = computed(() => isDirectChange(props.item))

/** 是否为创建，创建时的内容默认收起 */
const created = computed(() => props.item.operationType === OPERATION_TYPE.CREATE)

/** 附件类操作的文件清单 */
const files = computed(() => isAttachmentOperation(props.item.operationType)
  ? attachmentFilesOf(props.item)
  : [])
</script>

<template>
  <li class="group flex items-stretch gap-tight rounded-md px-tight transition-colors hover:bg-accent">
    <!-- 节点和竖线：竖线从节点下方连到这一条的底部 -->
    <div class="col items-center pt-tight">
      <OperationTypeIcon :type="props.item.operationType" :direct="direct" />
      <span v-if="!props.last" class="mt-1 w-px flex-1 bg-border" aria-hidden="true" />
    </div>

    <div class="col min-w-0 flex-1 gap-tight pt-tight pb-base">
      <div class="row min-h-7 gap-tight text-sm">
        <OperationTitle :item="props.item" />
        <OperationDirectBadge v-if="direct" />
        <div class="ml-auto row shrink-0 gap-tight">
          <div v-if="props.canOpenFull" class="row-hover-actions">
            <Button variant="link" size="sm" class="h-auto gap-1 p-0 align-baseline text-xs font-normal" @click="emit('openFull')">
              {{ t('page.operationLog.viewInFull') }}
              <ChevronRight class="size-3" aria-hidden="true" />
            </Button>
          </div>
          <time class="text-caption-muted" :datetime="props.item.occurredAt" :title="formatDisplayDateTime(props.item.occurredAt)">
            {{ formatDateTime(props.item.occurredAt, 'HH:mm') }}
          </time>
        </div>
      </div>

      <p v-if="direct" class="-mt-1 text-caption-muted">
        {{ t('page.operationLog.directNote') }}
      </p>
      <p v-if="props.item.reason" class="text-sm break-words whitespace-pre-wrap">
        {{ props.item.reason }}
      </p>

      <!-- 创建时填写的内容较多，默认收起 -->
      <template v-if="created && props.item.changes.length">
        <Button
          variant="outline"
          size="sm"
          class="h-control-tight gap-1 self-start px-tight text-xs font-normal has-[>svg]:px-tight"
          :aria-expanded="createdOpen"
          @click="toggleCreated()"
        >
          {{ t('page.operationLog.createdContent', { count: props.item.changes.length }) }}
          <ChevronDown :class="cn('size-3 text-muted-foreground transition-transform motion-reduce:transition-none', createdOpen && 'rotate-180')" aria-hidden="true" />
        </Button>
        <OperationFieldChanges v-if="createdOpen" :changes="props.item.changes" :fields="props.fields" />
      </template>
      <OperationFieldChanges
        v-else-if="props.item.changes.length"
        :changes="props.item.changes"
        :fields="props.fields"
        :limit="OPERATION_LOG_COLLAPSE_LIMIT"
      />
      <OperationAttachmentFiles
        v-if="files.length"
        :files="files"
        :limit="OPERATION_LOG_COLLAPSE_LIMIT"
        :removed="props.item.operationType === OPERATION_TYPE.FILE_REMOVE"
      />
      <OperationTaskLink :item="props.item" />
    </div>
  </li>
</template>
