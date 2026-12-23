<script setup lang="ts">
import type { UseRoleDataRulesReturn } from '../composables/useRoleDataRules'
import type { UseRoleFieldRulesReturn } from '../composables/useRoleFieldRules'
import { Save } from '@lucide/vue'
import { DataTableToolbar } from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useI18n } from 'vue-i18n'

// 数据权限和字段权限共用保存、搜索与刷新操作
defineOptions({ name: 'RoleRuleToolbar' })

const props = defineProps<{
  /** 当前页签的权限规则 */
  ctx: UseRoleDataRulesReturn | UseRoleFieldRulesReturn
  /** 当前操作者有权保存该角色的规则 */
  canSave: boolean
  /** 包含搜索结果以外的未保存修改 */
  dirty: boolean
  /** 当前页签可搜索的内容 */
  searchPlaceholder: string
}>()

/** 数据权限可在主操作后补充筛选项 */
defineSlots<{
  /** 保存按钮旁的配置状态筛选 */
  default?: () => unknown
}>()

const { t } = useI18n()

/** 规则面板共用的搜索词和读写状态 */
const { keyword, loading, saving, loadError, handleSave, load } = props.ctx

/** 刷新会覆盖当前页签的整份草稿 */
const { state: confirmOpen, setTrue: showConfirm, setFalse: hideConfirm } = useBoolean()

/** 有未保存的修改时先确认 */
function handleRefresh() {
  if (props.dirty) {
    showConfirm()
    return
  }
  void load()
}

/** 确认放弃修改后重新读取权限 */
function confirmRefresh() {
  hideConfirm()
  void load()
}
</script>

<template>
  <DataTableToolbar
    v-model:search="keyword"
    :search-placeholder="searchPlaceholder"
    :loading="loading || saving"
    @refresh="handleRefresh"
  >
    <template #actions>
      <LoadingButton
        v-if="canSave"
        :loading="saving"
        :disabled="loading || loadError"
        @click="handleSave"
      >
        <template #icon>
          <Save aria-hidden="true" />
        </template>
        {{ t('common.save') }}
      </LoadingButton>
      <slot />
    </template>
  </DataTableToolbar>
  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="t('form.discardTitle')"
    :message="t('page.system.role.ruleRefreshConfirm')"
    :ok-text="t('common.refresh')"
    :destructive="false"
    @confirm="confirmRefresh"
  />
</template>
