<script setup lang="ts">
import type { UseTenantModuleReturn } from '../composables/useTenantModule'
import type { UseTenantPlanMenuResetReturn } from '../composables/useTenantPlanMenuReset'
import { FormDialog } from '@panova/framework/components/form'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 保存前列出实际增减，版本变化时由后端拒绝旧预览
defineOptions({ name: 'TenantPlanMenuResetDialog' })

const props = defineProps<{
  /** 当前租户的菜单选择状态和操作 */
  module: UseTenantModuleReturn
  /** 按套餐重置菜单的预览与提交状态 */
  reset: UseTenantPlanMenuResetReturn
}>()

const { t } = useI18n()

/** 按当前语言显示菜单名称 */
const { menuName } = useMenuLabel()

/** 将菜单变更 ID 转为名称 */
const names = computed(() => new Map(props.module.allAssignableMenus.value.map(node => [
  node.id,
  menuName(node),
])))
</script>

<template>
  <LoadingButton
    v-if="props.reset.canReset.value"
    variant="ghost"
    size="sm"
    :loading="props.reset.loadingPreview.value"
    :disabled="props.module.loading.value || props.module.isDirty.value || !props.module.canSubmit.value"
    :title="props.module.isDirty.value ? t('tenantPlan.saveMenusFirst') : undefined"
    @click="props.reset.openMenuResetPreview"
  >
    {{ t('tenantPlan.resetMenus') }}
  </LoadingButton>
  <FormDialog
    :open="props.reset.open.value"
    :title="t('tenantPlan.resetMenus')"
    :description="props.reset.preview.value?.planName"
    :loading="props.reset.saving.value"
    :ok-disabled="!props.reset.changed.value"
    @update:open="props.reset.setOpen"
    @submit="props.reset.submitMenuReset"
  >
    <div v-if="props.reset.preview.value" class="col gap-loose">
      <p v-if="!props.reset.changed.value" class="text-description-muted">
        {{ t('tenantPlan.noMenuChanges') }}
      </p>
      <section v-if="props.reset.preview.value.addedIds.length" class="col gap-tight">
        <h3 class="text-title-compact">
          {{ t('page.system.tenant.moduleWillOpen', { count: props.reset.preview.value.addedIds.length }) }}
        </h3>
        <ul class="col gap-1">
          <li v-for="id in props.reset.preview.value.addedIds" :key="id" class="text-sm">
            {{ names.get(id) ?? id }}
          </li>
        </ul>
      </section>
      <section v-if="props.reset.preview.value.removedIds.length" class="col gap-tight">
        <h3 class="text-title-compact">
          <span class="text-destructive">
            {{ t('page.system.tenant.moduleWillClose', { count: props.reset.preview.value.removedIds.length }) }}
          </span>
        </h3>
        <ul class="col gap-1">
          <li v-for="id in props.reset.preview.value.removedIds" :key="id" class="text-sm">
            {{ names.get(id) ?? id }}
          </li>
        </ul>
      </section>
    </div>
  </FormDialog>
</template>
