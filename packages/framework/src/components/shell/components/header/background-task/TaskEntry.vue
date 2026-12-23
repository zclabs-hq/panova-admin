<script setup lang="ts">
import type { SystemTaskResult } from '@panova/framework/service/api'
import { CircleCheck, CircleExclamationPoint, ListTodo, LoaderCircle } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { MY_TASK_PERMISSION, ROUTE_PATH } from '@panova/framework/constants'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { hasTaskFailure, TASK_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBackgroundTaskStore } from '@panova/framework/stores/background-task'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { FloatingArrow } from '@panova/ui/components/ui-ext/floating-arrow'
import { Button } from '@panova/ui/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useTimeoutFn } from '@vueuse/core'
import { union } from 'es-toolkit'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import TaskDetailSheet from './TaskDetailSheet.vue'
import TaskRecord from './TaskRecord.vue'

/** 一轮任务全部结束后的汇总 */
interface FinishedRound {
  /** 本轮结束的任务数 */
  count: number
  /** 其中失败或有失败文件的任务数 */
  failed: number
  /** 其中成功结束的任务数 */
  succeeded: number
}

// 右上角任务入口，查看附件、单据和 Excel 任务的进度与结果
defineOptions({ name: 'TaskEntry' })

/** 全部结束后保持展开的时长 */
const LINGER_MS = 4_000

const { t } = useI18n()

/** 当前登录身份与权限判断 */
const authStore = useAuthStore()

/** 导航到当前命名空间下的我的任务页 */
const { navigateInNamespace } = useNavigation()

/** 后台任务与上传队列 */
const taskStore = useBackgroundTaskStore()

/** 已结束任务在面板中的显示天数，由用户上下文提供 */
const systemSetting = useSystemSettingStore()

/** 入口展开时显示进度文字，收起时只显示图标 */
const { state: expanded, setTrue: expand, setFalse: collapse } = useBoolean()

/** 本轮进行过的任务 */
const roundIds = ref<string[]>([])

/** 本轮全部结束后的汇总，收起后清空 */
const finishedRound = shallowRef<FinishedRound>()

/** 正在下载结果的任务 */
const downloadingId = ref<string>()

/** 展开时的文字：进行中显示数量，全部结束显示结果 */
const label = computed(() => {
  if (taskStore.activeCount > 0) {
    return t('task.entry.running', { count: taskStore.activeCount })
  }
  if (finishedRound.value?.failed) {
    return t('task.entry.finishedWithFailed', { count: finishedRound.value.count, failed: finishedRound.value.failed })
  }
  if (!finishedRound.value) {
    return t('task.entry.title')
  }
  // 有取消的任务时不说“已完成”
  return finishedRound.value.succeeded === finishedRound.value.count
    ? t('task.entry.finished', { count: finishedRound.value.count })
    : t('task.entry.ended', { count: finishedRound.value.count })
})

/** 展开时的底色和文字颜色：进行中使用主题色，失败使用错误状态色 */
const toneClass = computed(() => {
  if (taskStore.activeCount > 0) {
    return 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/15 dark:hover:bg-primary/20 dark:hover:text-primary'
  }
  return finishedRound.value?.failed
    ? 'bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive dark:bg-destructive/15 dark:hover:bg-destructive/20 dark:hover:text-destructive'
    : 'bg-muted hover:bg-accent dark:hover:bg-accent'
})

/** 全部成功结束后停留片刻再收起入口；卸载时自动清除 */
const { start: startLinger, stop: stopLinger } = useTimeoutFn(settle, LINGER_MS, { immediate: false })

/** 收起入口并清空本轮汇总 */
function settle() {
  stopLinger()
  finishedRound.value = undefined
  collapse()
}

/**
 * 打开或关闭任务面板；关闭时已经看过结果，没有进行中的任务就收起
 *
 * @param value 面板的目标状态
 */
function handleOpenChange(value: boolean) {
  taskStore.setPanelOpen(value)
  if (!value && taskStore.activeCount === 0) {
    settle()
  }
}

/**
 * 关闭任务浮层并跳转到「我的任务」页面
 */
function openAllTasks() {
  taskStore.setPanelOpen(false)
  void navigateInNamespace(ROUTE_PATH.MY_TASK)
}

/**
 * 下载打包结果，同一时间只下载一个
 *
 * @param task 有结果文件的任务
 */
async function handleDownload(task: SystemTaskResult) {
  if (downloadingId.value) {
    return
  }
  downloadingId.value = task.id
  try {
    await taskStore.downloadResult(task)
  }
  finally {
    downloadingId.value = undefined
  }
}

/**
 * 原工作簿和结果文件各有独立的下载状态
 *
 * @param task 导入任务
 * @returns 下载标记
 */
function sourceKey(task: SystemTaskResult): string {
  return `source:${task.id}`
}

/**
 * 下载导入上传的工作簿，和结果下载共用同一时间只下载一个的限制
 *
 * @param task 导入任务
 */
async function handleSourceDownload(task: SystemTaskResult) {
  if (downloadingId.value) {
    return
  }
  downloadingId.value = sourceKey(task)
  try {
    await taskStore.downloadSource(task)
  }
  finally {
    downloadingId.value = undefined
  }
}

// 记下本轮进行过的任务，全部结束后据此汇总结果
watch(() => taskStore.activeTasks, (tasks) => {
  roundIds.value = union(roundIds.value, tasks.map(task => task.id))
})

// 进行中时保持展开；全部结束后显示结果，没有失败的停留片刻后收起，有失败的一直停留到用户查看
watch(() => taskStore.activeCount, (count, previous) => {
  if (count > 0) {
    stopLinger()
    finishedRound.value = undefined
    expand()
    return
  }
  if (previous === 0) {
    return
  }

  const round = taskStore.tasks.filter(task => roundIds.value.includes(task.id))

  roundIds.value = []
  // 本轮没有生成任务（如准备失败）时直接收起，不显示“0 个任务已完成”
  if (round.length === 0) {
    settle()
    return
  }
  finishedRound.value = {
    count: round.length,
    failed: round.filter(hasTaskFailure).length,
    succeeded: round.filter(task => task.status === TASK_STATUS.SUCCEEDED).length,
  }
  if (!finishedRound.value.failed) {
    startLinger()
  }
})

// 新任务开始时展开入口
watch(() => taskStore.lastStartedAt, expand)

onMounted(taskStore.start)

onBeforeUnmount(taskStore.stop)
</script>

<template>
  <Popover :open="taskStore.panelOpen" @update:open="handleOpenChange">
    <!-- 在 Tooltip 外设置独立锚点，避免嵌套的 Popper 上下文接管弹层定位 -->
    <PopoverAnchor as="span" class="inline-flex">
      <Tooltip :disabled="expanded">
        <TooltipTrigger as-child>
          <PopoverTrigger as-child>
            <Button
              :data-tour="TOUR_ANCHOR.TASKS"
              type="button"
              variant="ghost"
              size="icon"
              :class="cn(
                'size-control',
                expanded && ['w-auto gap-tight px-tight text-xs', toneClass],
              )"
              :aria-label="t('task.entry.title')"
            >
              <LoaderCircle v-if="expanded && taskStore.activeCount > 0" class="size-4 motion-safe:animate-spin" aria-hidden="true" />
              <CircleExclamationPoint v-else-if="expanded && finishedRound?.failed" class="size-4" aria-hidden="true" />
              <CircleCheck v-else-if="expanded && finishedRound" class="size-4" aria-hidden="true" />
              <ListTodo v-else class="size-4" aria-hidden="true" />
              <!-- 进度文字从右侧滑出；系统设置了减少动态效果时直接出现 -->
              <Transition
                enter-active-class="transition duration-240 ease-out motion-reduce:transition-none"
                enter-from-class="translate-x-4 opacity-0"
              >
                <span v-if="expanded">{{ label }}</span>
              </Transition>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {{ t('task.entry.title') }}
        </TooltipContent>
      </Tooltip>
    </PopoverAnchor>

    <!-- 箭头指向任务按钮，和头像、导览菜单一致；箭头要露在面板外，裁剪和滚动放在内层 -->
    <PopoverContent align="end" :side-offset="0" :collision-padding="8" class="relative w-100 max-w-viewport-base overflow-visible p-0">
      <div class="col max-h-(--reka-popover-content-available-height) overflow-hidden rounded-[inherit]">
        <div class="row-between shrink-0 border-b divider-soft p-tight">
          <span class="text-title-compact">{{ t('task.entry.title') }}</span>
          <Button
            v-if="taskStore.finishedTasks.length"
            variant="ghost"
            size="sm"
            class="h-control-tight text-xs text-muted-foreground"
            @click="taskStore.clearTasks(taskStore.finishedTasks.map(task => task.id))"
          >
            {{ t('task.panel.clearFinished') }}
          </Button>
        </div>

        <div class="col max-h-96 scroll-y-fill gap-tight p-tight">
          <EmptyState v-if="taskStore.tasks.length === 0 && !taskStore.loading" :text="t('task.panel.empty')" :icon="ListTodo" class="h-40" />

          <section v-if="taskStore.activeTasks.length" class="col gap-1">
            <h3 class="row gap-1 px-tight text-label-muted">
              {{ t('task.panel.active') }}
              <span>{{ taskStore.activeTasks.length }}</span>
            </h3>
            <TaskRecord
              v-for="task in taskStore.activeTasks"
              :key="task.id"
              :task="task"
              :progress="taskStore.getUploadProgress(task)"
              @cancel="taskStore.cancelTask(task)"
            />
          </section>

          <section
            v-if="taskStore.finishedTasks.length"
            :class="cn('col gap-1', taskStore.activeTasks.length && 'border-t divider-soft pt-tight')"
          >
            <h3 class="px-tight text-label-muted">
              {{ t('task.panel.finished') }}
            </h3>
            <TaskRecord
              v-for="task in taskStore.finishedTasks"
              :key="task.id"
              :task="task"
              :retryable="taskStore.canRetryTask(task)"
              :downloading="downloadingId === task.id"
              :downloading-source="downloadingId === sourceKey(task)"
              @clear="taskStore.clearTasks([task.id])"
              @download="handleDownload(task)"
              @download-source="handleSourceDownload(task)"
              @inspect="taskStore.openTask(task.id)"
              @retry="taskStore.retryTask(task)"
            />
          </section>
        </div>

        <div class="row-between shrink-0 gap-tight border-t divider-soft bg-muted/40 p-tight">
          <p class="min-w-0 flex-1 text-caption-muted">
            {{ t('task.panel.uploadHint') }}{{ t('task.panel.recentHint', { days: systemSetting.taskListDays }) }}
          </p>
          <Button
            v-if="authStore.hasPerm(MY_TASK_PERMISSION)"
            variant="link"
            size="sm"
            class="h-auto shrink-0 px-0 text-xs"
            @click="openAllTasks"
          >
            {{ t('task.viewAll') }}
          </Button>
        </div>
      </div>
      <FloatingArrow kind="popover" />
    </PopoverContent>
  </Popover>

  <TaskDetailSheet
    :open="taskStore.sheetOpen"
    :task-id="taskStore.sheetTaskId"
    @update:open="taskStore.setTaskSheetOpen"
  />
</template>
