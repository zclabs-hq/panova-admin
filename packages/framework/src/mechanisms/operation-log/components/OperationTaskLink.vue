<script setup lang="ts">
import type { OperationHistoryResult } from '@panova/framework/service/api'
import { ListTodo } from '@lucide/vue'
import { TaskDetailSheet } from '@panova/framework/components/shell'
import { Button } from '@panova/ui/components/ui/button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { taskIdOf } from '../shared/timeline'

// 根据操作日志 ID 打开关联任务的只读详情
defineOptions({ name: 'OperationTaskLink' })

const props = defineProps<{
  /** 操作记录 */
  item: Pick<OperationHistoryResult, 'id' | 'extra'>
}>()

const { t } = useI18n()

/** 只读任务详情抽屉开关 */
const { state: sheetOpen, setTrue: showSheet, setValue: setSheetOpen } = useBoolean()

/** 第一次点击时才挂载抽屉，避免为每条操作记录都创建隐藏的抽屉 */
const { state: sheetMounted, setTrue: mountSheet } = useBoolean()

/** 关联的任务 ID */
const taskId = computed(() => taskIdOf(props.item))

/**
 * 打开关联任务的只读详情抽屉
 */
function handleOpenTask() {
  if (!taskId.value) {
    return
  }
  mountSheet()
  showSheet()
}
</script>

<template>
  <Button
    v-if="taskId"
    variant="link"
    size="sm"
    class="h-auto gap-1 self-start p-0 align-baseline text-xs font-normal"
    @click="handleOpenTask"
  >
    <ListTodo class="size-3.5" aria-hidden="true" />
    {{ t('page.operationLog.openTask') }}
  </Button>

  <TaskDetailSheet
    v-if="taskId && sheetMounted"
    :open="sheetOpen"
    :operation-id="props.item.id"
    readonly
    @update:open="setSheetOpen"
  />
</template>
