<script setup lang="ts">
import type { SysRoleResult } from '@panova/framework/service/api'
import type { RoleDataRuleStatus, UseRoleDataRulesReturn } from '../composables/useRoleDataRules'
import { DataTablePagination, DataTableRoot, DataTableTable, DataTableToolbarSelect } from '@panova/framework/components/data-table'
import { EmptyState } from '@panova/framework/components/feedback'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RoleDataScopeEditor from './RoleDataScopeEditor.vue'
import RoleRuleToolbar from './RoleRuleToolbar.vue'

/** 当前角色决定资源规则的加载和保存目标 */
interface Props {
  /** 当前选中角色；为空时面板显示授权引导 */
  role?: SysRoleResult | null
  /** 资源规则的加载、草稿和保存，由角色页创建 */
  ctx: UseRoleDataRulesReturn
}

// 展示角色的资源读写规则并提交完整草稿
defineOptions({ name: 'RoleDataRulePanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 用语义色区分内置权限、已配置、未配置和未保存状态 */
const DATA_RULE_STATUS_CLASSES = {
  unconfigured: TONE_CLASS.muted,
  configured: TONE_CLASS.success,
  unsaved: TONE_CLASS.warning,
  builtin: TONE_CLASS.info,
} satisfies Record<RoleDataRuleStatus, string>

/** 页面传入的资源规则状态 */
const {
  table,
  canViewTableNames,
  isBuiltinScope,
  statusFilter,
  statusOptions,
  rows,
  loading,
  saving,
  loadError,
  getRowStatus,
  load,
  handleScopeChange,
} = props.ctx

/** 状态和关键词筛选不影响刷新前的草稿检查 */
const dirty = computed(() => rows.value.some(row => getRowStatus(row) === 'unsaved'))

/** 平台管理员可按底层表名搜索 */
const searchPlaceholder = computed(() => t(canViewTableNames.value
  ? 'page.system.role.dataRuleSearch'
  : 'page.system.role.dataRuleResourceSearch'))
</script>

<template>
  <!-- 工具栏保留外扩焦点环，规则表格在内部滚动 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <RoleRuleToolbar
      v-if="props.role"
      :key="props.role.id"
      :ctx="props.ctx"
      :can-save="!isBuiltinScope && authStore.hasPerm('sys:role:data-rule:assign')"
      :dirty="dirty"
      :search-placeholder="searchPlaceholder"
    >
      <DataTableToolbarSelect
        v-if="!isBuiltinScope"
        v-model="statusFilter"
        class="w-52 sm:w-56"
        :label="t('page.system.role.dataRuleStatusLabel')"
        :options="statusOptions"
        :parse="value => statusOptions.find(option => option.value === value)?.value ?? ''"
      />
    </RoleRuleToolbar>

    <EmptyState v-if="!props.role" class="min-h-0 flex-1" :text="t('page.system.role.authorizationEmpty')" />
    <div v-else-if="loadError" class="col min-h-0 flex-1 items-center justify-center gap-base">
      <p class="text-description-muted">
        {{ t('page.system.role.dataRuleLoadFailed') }}
      </p>
      <Button type="button" variant="outline" size="sm" @click="load">
        {{ t('common.retry') }}
      </Button>
    </div>
    <DataTableRoot v-else class="min-h-0 flex-1" surface="card">
      <!-- 单元格内是范围编辑器，关闭行右键菜单，避免干扰编辑操作 -->
      <DataTableTable
        :table="table"
        :loading="loading"
        :enable-row-context-menu="false"
        :inert="loading || saving"
        :empty-text="rows.length === 0 ? t('page.system.role.dataRuleEmpty') : t('common.noResults')"
      >
        <template #cell-label="{ row }">
          <div class="row-between min-w-0 gap-tight">
            <span class="min-w-0 truncate" :title="row.code">{{ row.label }}</span>
            <span
              class="shrink-0 whitespace-nowrap" :class="[
                BADGE_BASE_CLASS,
                DATA_RULE_STATUS_CLASSES[getRowStatus(row)],
              ]"
            >
              {{ t(`page.system.role.dataRuleStatus.${getRowStatus(row)}`) }}
            </span>
          </div>
        </template>
        <template v-if="canViewTableNames" #cell-tableName="{ row }">
          <span class="font-mono text-caption-muted">{{ row.tableName ?? EMPTY_VALUE_PLACEHOLDER }}</span>
        </template>
        <template #header-read>
          <span :title="t('page.system.role.dataRuleReadHint')">{{ t('page.system.role.dataRuleRead') }}</span>
        </template>
        <template #header-write>
          <span :title="t('page.system.role.dataRuleWriteHint')">{{ t('page.system.role.dataRuleWrite') }}</span>
        </template>
        <template #cell-read="{ row }">
          <div class="row min-w-0" role="group" :aria-label="`${row.label} ${t('page.system.role.dataRuleRead')}`">
            <span v-if="isBuiltinScope" class="text-sm">{{ t('page.system.role.dataRuleBuiltinScope') }}</span>
            <RoleDataScopeEditor
              v-else
              :resource-code="row.code"
              :scope="row.read"
              :supported-scope-types="row.supportedScopeTypes"
              :filterable="row.filterable"
              @change="value => handleScopeChange(row.code, 'read', value)"
            />
          </div>
        </template>
        <template #cell-write="{ row }">
          <div class="row min-w-0" role="group" :aria-label="`${row.label} ${t('page.system.role.dataRuleWrite')}`">
            <span v-if="isBuiltinScope" class="text-sm">{{ t('page.system.role.dataRuleBuiltinScope') }}</span>
            <RoleDataScopeEditor
              v-else
              :resource-code="row.code"
              :scope="row.write"
              :supported-scope-types="row.supportedScopeTypes"
              :filterable="row.filterable"
              @change="value => handleScopeChange(row.code, 'write', value)"
            />
          </div>
        </template>
      </DataTableTable>
      <template #pagination>
        <DataTablePagination :table="table" :loading="loading || saving" />
      </template>
    </DataTableRoot>
  </section>
</template>
