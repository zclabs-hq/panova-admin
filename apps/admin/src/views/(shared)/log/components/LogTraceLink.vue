<script setup lang="ts">
import type { LogPageKind } from '../composables/useLogNavigation'
import { ChevronDown } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@panova/ui/components/ui/dropdown-menu'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLogNavigation } from '../composables/useLogNavigation'

// 按追踪标识筛选当前日志或打开关联模块
defineOptions({ name: 'LogTraceLink' })

/** `page` 表示当前日志模块；`from` 和 `until` 使用列表已提交的时间范围 */
const props = withDefaults(defineProps<{
  /** 关联同一次执行的追踪标识 */
  traceId?: Nullable<string>
  /** 关联跳转使用的日志模块 */
  page?: LogPageKind
  /** 查询起始时间，包含该时刻 */
  from?: string
  /** 关联查询的结束时间，不包含该时刻 */
  until?: string
}>(), {
  traceId: '',
  page: 'data-change',
  from: '',
  until: '',
})

/** 打开关联日志模块的方法 */
const { open } = useLogNavigation()

const { t } = useI18n()

/** 当前账号、后台身份和权限状态 */
const authStore = useAuthStore()

/** 关联菜单排除当前模块和没有查看权限的模块，主按钮仍用于筛选当前列表 */
const relatedPages = computed(() => [
  {
    page: 'operation',
    label: t('route.log.operation'),
    permission: 'log:operation:page',
  },
  {
    page: 'data-change',
    label: t('route.log.dataChange'),
    permission: 'log:data-change:page',
  },
  {
    page: 'login',
    label: t('route.log.login'),
    permission: 'log:login:page',
  },
  {
    page: 'api',
    label: t('route.log.api'),
    permission: 'log:api:page',
  },
  {
    page: 'exception',
    label: t('route.log.exception'),
    permission: 'log:exception:page',
  },
].filter(entry => entry.page !== props.page && authStore.hasPerm(entry.permission)))

/** 没有追踪标识时不提供跳转目标；关联查询保留来源列表的时间范围 */
const target = computed(() => {
  const id = props.traceId?.trim() ?? ''

  if (!id) {
    return null
  }
  return {
    traceId: id,
    from: props.from,
    to: props.until,
  }
})

/**
 * 确认目标属于日志模块后，携带当前追踪条件跳转
 * @param page 用户选择的关联日志模块
 */
function openRelated(page: string) {
  if (target.value && (page === 'operation' || page === 'data-change' || page === 'login' || page === 'api' || page === 'exception')) {
    void open(page, target.value)
  }
}
</script>

<template>
  <span v-if="target" class="row-inline max-w-full min-w-0 gap-1">
    <Button
      type="button"
      variant="link"
      size="sm"
      :title="`${t('page.log.filterTrace')}：${props.traceId}`"
      class="h-auto min-w-0 shrink p-0 align-baseline font-mono text-xs font-normal"
      @click="open(props.page, target)"
    >
      <span class="truncate">{{ props.traceId }}</span>
    </Button>
    <DropdownMenu v-if="relatedPages.length">
      <DropdownMenuTrigger as-child>
        <ActionIconButton :label="t('page.log.relatedLogs')">
          <ChevronDown aria-hidden="true" />
        </ActionIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem v-for="entry in relatedPages" :key="entry.page" @select="openRelated(entry.page)">
          {{ entry.label }}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </span>
  <span
    v-else
    class="text-muted-foreground"
  >-</span>
</template>
