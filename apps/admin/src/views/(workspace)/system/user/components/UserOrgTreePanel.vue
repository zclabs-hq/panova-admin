<script setup lang="ts">
import type { SysOrgTreeResult } from '@panova/framework/service/api'
import type { UseUserOrgTreePanelCtx } from '../composables/useUserPage'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Search } from '@lucide/vue'
import { AsidePanel } from '@panova/framework/components/page'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { Label } from '@panova/ui/components/ui/label'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Switch } from '@panova/ui/components/ui/switch'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'
import { getOrgNodeIcon } from '@/views/(workspace)/system/org'
import { getTreeIndentClass } from '../shared/user-tree'

// 用户列表页左侧组织树，点击节点过滤用户，也可只看未分配组织的用户
defineOptions({ name: 'UserOrgTreePanel' })

const props = defineProps<Props>()

// 移动端从组织树进入右侧用户表格；桌面端左右同屏，父组件不用处理这个选择事件
const emit = defineEmits<{
  /** 移动端选择组织后切到用户列表 */
  select: []
}>()

interface Props {
  /** 用户归属组织树、筛选与节点选择状态 */
  ctx: UseUserOrgTreePanelCtx
}

const { t } = useI18n()

/** 组织树操作与当前选择状态 */
const ctx = props.ctx

/** 展开或收起用户筛选组织树 */
function handleToggleExpandAll() {
  ctx.toggleExpandAll()
}

/**
 * 选中组织并按组织过滤用户列表
 *
 * @param node 用户选中的组织
 */
function handleSelectOrg(node: SysOrgTreeResult) {
  ctx.selectOrg(node)
  emit('select')
}

/**
 * 展开或收起单个用户筛选组织节点
 *
 * @param id 要展开或收起的组织 ID
 */
function handleToggleExpand(id: string) {
  ctx.toggleExpand(id)
}
</script>

<template>
  <AsidePanel
    :title="t('page.system.user.orgPanelTitle')"
  >
    <template #actions>
      <div class="row shrink-0 gap-1">
        <ActionIconButton
          :label="ctx.isAllExpanded.value ? t('common.collapseAll') : t('common.expandAll')"
          @click="handleToggleExpandAll"
        >
          <component :is="ctx.isAllExpanded.value ? ChevronsDownUp : ChevronsUpDown" aria-hidden="true" />
        </ActionIconButton>
      </div>
    </template>

    <template #before-content>
      <div class="col shrink-0 gap-tight p-tight">
        <TextInput
          v-model="ctx.rootKeyword.value"
          :placeholder="t('page.system.user.orgSearchPlaceholder')"
        >
          <template #prefix>
            <Search class="size-4" aria-hidden="true" />
          </template>
        </TextInput>
        <div class="row-between gap-tight rounded-md surface-subtle p-tight">
          <Label
            for="user-org-unassigned-switch"
            class="cursor-pointer text-xs leading-normal font-normal text-muted-foreground"
            :title="t('page.system.user.orgUnassignedDesc')"
          >
            {{ t('page.system.user.orgUnassignedLabel') }}
          </Label>
          <Switch
            id="user-org-unassigned-switch"
            :model-value="ctx.unassignedOnly.value"
            @update:model-value="ctx.setUnassignedOnly"
          />
        </div>
      </div>
    </template>

    <div v-if="ctx.rootLoading.value" class="option-list">
      <Skeleton v-for="n in 8" :key="n" class="h-control-spacious" />
    </div>
    <div
      v-else-if="ctx.flatOrgNodes.value.length === 0"
      class="state-empty-muted"
    >
      {{ t('common.empty') }}
    </div>
    <div
      v-else
      class="option-list transition-opacity"
      :class="ctx.unassignedOnly.value && 'pointer-events-none opacity-60'"
    >
      <!-- 未分配开关开启时，左侧组织选择不影响请求结果，组织树变淡并禁止交互 -->
      <div
        v-for="item in ctx.flatOrgNodes.value"
        :key="item.node.id"
        :class="cn(
          'group choice-row',
          getTreeIndentClass(item.level),
          ctx.selectedOrg.value?.id === item.node.id && 'option-row-selected',
        )"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="tree-expand-trigger"
          :class="!item.hasChildren && 'invisible'"
          :tabindex="item.hasChildren ? 0 : -1"
          :aria-label="`${t(ctx.expandedIds.value.has(item.node.id) ? 'common.collapseAll' : 'common.expandAll')} ${item.node.name}`"
          :aria-expanded="ctx.expandedIds.value.has(item.node.id)"
          :disabled="ctx.unassignedOnly.value"
          @click.stop="handleToggleExpand(item.node.id)"
        >
          <ChevronRight
            class="size-3.5 transition-transform"
            :class="ctx.expandedIds.value.has(item.node.id) && 'rotate-90'"
            aria-hidden="true"
          />
        </Button>
        <Button type="button" variant="ghost" class="tree-label-trigger h-control-spacious py-0" :aria-pressed="ctx.selectedOrg.value?.id === item.node.id" :disabled="ctx.unassignedOnly.value" @click="handleSelectOrg(item.node)">
          <div class="row-center size-5 shrink-0 text-muted-foreground">
            <component :is="getOrgNodeIcon(item.node)" class="size-4" aria-hidden="true" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate leading-5">
              {{ item.node.name }}
            </p>
          </div>
        </Button>
      </div>
    </div>
  </AsidePanel>
</template>
