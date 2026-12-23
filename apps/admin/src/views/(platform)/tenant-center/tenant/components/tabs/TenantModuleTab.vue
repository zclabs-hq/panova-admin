<script setup lang="ts">
import type { TenantResult } from '@panova/framework/service/api'
import type { TenantModuleNode, UseTenantModuleReturn } from '../../composables/useTenantModule'
import { RotateCcw, Save } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { Button } from '@panova/ui/components/ui/button'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TenantMenuSelect from '../TenantMenuSelect.vue'
import TenantPlanMenuResetDialog from '../TenantPlanMenuResetDialog.vue'

/** 确认框里按变化类型分组的菜单清单 */
interface ChangeGroup {
  key: string
  titleKey: string
  tagClass: string
  nodes: TenantModuleNode[]
}

// 租户详情的模块开通标签页：勾选时在行内标出变化，底部统一撤销或保存
defineOptions({ name: 'TenantModuleTab' })

const props = withDefaults(defineProps<{
  /** 当前租户，切换时可暂时为空 */
  tenant?: Nullable<TenantResult>
  /** 当前租户的模块开通状态 */
  module: UseTenantModuleReturn
}>(), {
  tenant: null,
})

const { t } = useI18n()

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 确认框每组最多列出的菜单数，其余合并成数量 */
const CHANGE_PREVIEW_LIMIT = 12

/** 确认框列出本次将开通和将关闭的菜单，没有变化的分组不显示 */
const changeGroups = computed<ChangeGroup[]>(() => [
  {
    key: 'added',
    titleKey: 'page.system.tenant.moduleWillOpen',
    tagClass: TONE_CLASS.success,
    nodes: props.module.changes.value.added,
  },
  {
    key: 'removed',
    titleKey: 'page.system.tenant.moduleWillClose',
    tagClass: TONE_CLASS.destructive,
    nodes: props.module.changes.value.removed,
  },
].filter(group => group.nodes.length > 0))
</script>

<template>
  <div class="col h-full min-h-0 gap-tight">
    <EmptyState v-if="!props.tenant" class="min-h-0 flex-1" :text="t('page.system.tenant.noTenantSelected')" />
    <TenantMenuSelect v-else :module="props.module" :readonly="!props.module.canActivate.value" @refresh="props.module.refresh">
      <template #actions>
        <TenantPlanMenuResetDialog :module="props.module" :reset="props.module.planReset" />
      </template>
    </TenantMenuSelect>

    <!-- 底部保存栏：有改动时提示数量，撤销回到已保存状态 -->
    <footer v-if="props.module.canActivate.value" class="row-between shrink-0 flex-wrap gap-base border-t pt-base">
      <span
        class="min-w-0 truncate text-sm"
        :class="props.module.isDirty.value ? 'text-warning' : 'text-muted-foreground'"
      >
        {{ props.module.isDirty.value
          ? t('page.system.tenant.moduleUnsaved', { count: props.module.changeCount.value })
          : t('page.system.tenant.moduleSummary', {
            current: props.module.activatedAssignableCount.value,
            total: props.module.assignableCount.value,
          }) }}
      </span>
      <div class="ml-auto row shrink-0 gap-tight">
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="!props.module.isDirty.value || props.module.loading.value"
          @click="props.module.resetSelection"
        >
          <RotateCcw class="size-4" />
          {{ t('page.system.tenant.moduleResetChanges') }}
        </Button>
        <Button
          type="button"
          size="sm"
          :disabled="!props.module.canSubmit.value || !props.module.isDirty.value"
          @click="props.module.openSubmit"
        >
          <Save class="size-4" />
          {{ t('common.save') }}
        </Button>
      </div>
    </footer>

    <!-- 保存前的二次确认，列出本次开通和关闭的菜单 -->
    <ConfirmDialog
      v-if="props.module.canActivate.value"
      :ctx="props.module.confirm"
      :title="t('page.system.tenant.moduleConfirmTitle')"
      :destructive="false"
      :ok-text="t('common.save')"
    >
      <div v-if="changeGroups.length > 0" class="col gap-base">
        <section v-for="group in changeGroups" :key="group.key" class="col gap-tight">
          <h4 class="text-label-muted">
            {{ t(group.titleKey, { count: group.nodes.length }) }}
          </h4>
          <div class="row flex-wrap gap-1">
            <span
              v-for="node in group.nodes.slice(0, CHANGE_PREVIEW_LIMIT)"
              :key="node.id"
              :class="[BADGE_BASE_CLASS, group.tagClass]"
            >
              {{ menuName(node) }}
            </span>
            <span
              v-if="group.nodes.length > CHANGE_PREVIEW_LIMIT"
              class="px-tight py-0.5 text-caption-muted"
            >
              {{ t('page.system.tenant.moduleMoreChanges', { count: group.nodes.length - CHANGE_PREVIEW_LIMIT }) }}
            </span>
          </div>
        </section>
      </div>
    </ConfirmDialog>
  </div>
</template>
