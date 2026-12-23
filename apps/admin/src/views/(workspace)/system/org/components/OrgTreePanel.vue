<script setup lang="ts">
import type { SysOrgTreeResult } from '@panova/framework/service/api'
import type { UseOrgPageReturn } from '../composables/useOrgPage'
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Pencil, Plus, Search, Trash } from '@lucide/vue'
import { AsidePanel } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useI18n } from 'vue-i18n'
import { canCreateChildOrg, getTreeIndentClass } from '../shared/org-form'
import { getOrgNodeIcon } from '../shared/org-tree'

// 组织树结构选择面板
defineOptions({ name: 'OrgTreePanel' })

const props = defineProps<Props>()

// 移动端从组织树进入右侧部门列表；桌面端左右同屏，父组件不用处理这个选择事件
const emit = defineEmits<{
  /** 移动端选中组织后切到部门列表 */
  select: []
}>()

interface Props {
  /** 组织树、搜索与选中节点状态 */
  ctx: UseOrgPageReturn
}

/** 组织树加载与编辑入口 */
const { roots, orgOperate } = props.ctx

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 组织类型的文案和配色由字典 org_type 提供 */
const orgTypeDict = useDict(DICT_TYPE.ORG_TYPE)

/** 展开或收起全部组织树节点 */
function handleToggleExpandAll() {
  roots.toggleExpandAll()
}

/** 创建根级组织 */
function handleCreateRoot() {
  orgOperate.form.handleOpenCreateSheet()
}

/**
 * 选中组织并加载右侧部门数据
 *
 * @param node 用户选中的组织
 */
function handleSelectOrg(node: SysOrgTreeResult) {
  roots.selectOrg(node)
  emit('select')
}

/**
 * 展开或收起单个组织节点
 *
 * @param id 要展开或收起的组织 ID
 */
function handleToggleExpand(id: string) {
  roots.toggleExpand(id)
}

/**
 * 在当前组织下创建子组织
 *
 * @param node 新组织的上级组织
 */
function handleCreateChild(node: SysOrgTreeResult) {
  orgOperate.form.handleOpenCreateSheet(node)
}

/**
 * 编辑当前组织信息
 *
 * @param node 要编辑的组织
 * @param parent 当前组织的父节点
 */
function handleEditOrg(node: SysOrgTreeResult, parent: Nullable<SysOrgTreeResult>) {
  orgOperate.handleEdit(node, parent)
}

/**
 * 对当前组织发起删除确认
 *
 * @param node 要删除的组织
 */
function handleDeleteOrg(node: SysOrgTreeResult) {
  orgOperate.handleOpenDeleteDialog(node)
}
</script>

<template>
  <!-- 组织树面板：左侧选组织，选中后右侧才加载对应部门 -->
  <AsidePanel
    :title="t('page.system.org.panelTitle')"
    :description="t('page.system.org.panelDesc')"
  >
    <template #actions>
      <div class="row shrink-0 gap-1">
        <ActionIconButton
          :label="roots.isAllExpanded.value ? t('common.collapseAll') : t('common.expandAll')"
          @click="handleToggleExpandAll"
        >
          <component :is="roots.isAllExpanded.value ? ChevronsDownUp : ChevronsUpDown" aria-hidden="true" />
        </ActionIconButton>
        <ActionIconButton v-if="authStore.hasPerm('sys:org:create')" :label="`${t('common.create')} ${t('common.entity.org')}`" @click="handleCreateRoot">
          <Plus aria-hidden="true" />
        </ActionIconButton>
      </div>
    </template>

    <template #before-content>
      <div class="shrink-0 p-tight">
        <TextInput
          v-model="roots.rootKeyword.value"
          :placeholder="t('page.system.org.searchPlaceholder')"
        >
          <template #prefix>
            <Search class="size-4" aria-hidden="true" />
          </template>
        </TextInput>
      </div>
    </template>

    <div v-if="roots.rootLoading.value" class="option-list">
      <Skeleton v-for="n in 8" :key="n" class="h-control-spacious" />
    </div>
    <div
      v-else-if="roots.flatOrgNodes.value.length === 0"
      class="state-empty-muted"
    >
      {{ t('common.empty') }}
    </div>
    <!-- 组织树列表：按层级展开的节点，点行选中，悬停显示操作 -->
    <div v-else class="option-list">
      <div
        v-for="item in roots.flatOrgNodes.value"
        :key="item.node.id"
        :class="cn(
          'group choice-row',
          getTreeIndentClass(item.level),
          roots.selectedOrg.value?.id === item.node.id && 'option-row-selected',
        )"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="tree-expand-trigger"
          :class="!item.hasChildren && 'invisible'"
          :tabindex="item.hasChildren ? 0 : -1"
          :aria-label="`${t(roots.expandedIds.value.has(item.node.id) ? 'common.collapseAll' : 'common.expandAll')} ${item.node.name}`"
          :aria-expanded="roots.expandedIds.value.has(item.node.id)"
          @click.stop="handleToggleExpand(item.node.id)"
        >
          <ChevronRight
            class="size-3.5 transition-transform"
            :class="roots.expandedIds.value.has(item.node.id) && 'rotate-90'"
            aria-hidden="true"
          />
        </Button>
        <Button type="button" variant="ghost" class="tree-label-trigger h-control-spacious py-0" :aria-pressed="roots.selectedOrg.value?.id === item.node.id" @click="handleSelectOrg(item.node)">
          <div class="row-center size-5 shrink-0 text-muted-foreground">
            <component :is="getOrgNodeIcon(item.node)" class="size-4" aria-hidden="true" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate leading-5">
              {{ item.node.name }}
            </p>
          </div>
        </Button>
        <span
          class="shrink-0"
          :class="[BADGE_BASE_CLASS, orgTypeDict.colorClass(item.node.orgType)]"
        >
          {{ orgTypeDict.label(item.node.orgType) }}
        </span>
        <!-- 悬停操作：加子级（仅允许建子级的类型）、编辑、删除 -->
        <div class="row-hover-actions">
          <ActionIconButton
            v-if="canCreateChildOrg(item.node) && authStore.hasPerm('sys:org:create')"
            :label="t('page.system.org.createChildTitle', { name: item.node.name })"
            @click.stop="handleCreateChild(item.node)"
          >
            <Plus aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton v-if="authStore.hasPerm('sys:org:update')" :label="`${t('common.edit')} ${item.node.name}`" @click.stop="handleEditOrg(item.node, item.parent)">
            <Pencil aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton v-if="authStore.hasPerm('sys:org:delete')" :label="`${t('common.delete')} ${item.node.name}`" variant="destructive" @click.stop="handleDeleteOrg(item.node)">
            <Trash aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>
    </div>
  </AsidePanel>
</template>
