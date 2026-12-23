<script setup lang="ts">
import type { UseCodeRulePageReturn } from '../composables/useCodeRulePage'
import { Plus, TriangleExclamationPoint } from '@lucide/vue'
import {
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { useAuthStore } from '@panova/framework/stores/auth'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { useI18n } from 'vue-i18n'
import CodeRuleIssuedSheet from './CodeRuleIssuedSheet.vue'
import CodeRuleOperateSheet from './CodeRuleOperateSheet.vue'
import CodeRuleSequenceDialog from './CodeRuleSequenceDialog.vue'

// 编码规则页，含规则列表、编辑抽屉、生成记录（可从中调整流水值）、调整流水值弹窗和删除确认，工作区切换由入口通过 toolbar-before 插槽放在新建按钮后
defineOptions({ name: 'CodeRulePage' })

const props = defineProps<Props>()

interface Props {
  /** 页面状态 */
  ctx: UseCodeRulePageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #toolbar>
        <DataTableToolbar :table="props.ctx.table.table" :loading="props.ctx.loading.value" @refresh="props.ctx.refresh">
          <template #actions>
            <Button v-if="authStore.hasPerm('sys:code-rule:create')" size="sm" :disabled="!props.ctx.ready.value" @click="props.ctx.form.handleOpenCreateSheet()">
              <Plus class="size-4" />
              {{ props.ctx.tenantRule.value ? t('page.system.codeRule.createFromPlatform') : t('page.system.codeRule.create') }}
            </Button>
            <slot name="toolbar-before" />
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable
        :table="props.ctx.table.table"
        :loading="props.ctx.loading.value"
        :empty-text="props.ctx.ready.value ? undefined : t('page.system.codeRule.selectTenantFirst')"
        :show-footer="false"
        @refresh="props.ctx.refresh"
      >
        <template #cell-status="{ row }">
          <div class="row-inline gap-tight">
            <component :is="renderDictBadge(statusDict, row.status)" />
            <Tooltip v-if="row.incompatible">
              <TooltipTrigger as-child>
                <PlainButton
                  :class="[BADGE_BASE_CLASS, TONE_CLASS.destructive]"
                  :aria-label="t('page.system.codeRule.incompatibleView')"
                >
                  <TriangleExclamationPoint class="size-3" aria-hidden="true" />
                  {{ t('page.system.codeRule.incompatible') }}
                </PlainButton>
              </TooltipTrigger>
              <TooltipContent class="col max-w-80 gap-1">
                <p class="font-medium">
                  {{ t('page.system.codeRule.incompatibleTitle') }}
                </p>
                <p v-if="row.incompatibleMessage" class="text-xs">
                  {{ row.incompatibleMessage }}
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
        </template>

        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="props.ctx.rowActions" class="justify-center">
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions" />
        </template>
      </DataTableTable>
    </DataTableRoot>

    <CodeRuleOperateSheet :ctx="props.ctx" />
    <CodeRuleIssuedSheet :issued="props.ctx.issued" @adjust-sequence="props.ctx.adjustSequence" />
    <CodeRuleSequenceDialog :sequence="props.ctx.sequence" />
    <ConfirmDialog :ctx="props.ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
