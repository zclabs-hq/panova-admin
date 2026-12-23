<script setup lang="ts">
import type { UsePositionRoleAssignReturn } from '../composables/usePositionRoleAssign'
import { Info as HintIcon } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { OptionTransfer } from '@panova/ui/components/ui-ext/transfer'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 岗位角色分配侧边抽屉
defineOptions({ name: 'PositionRoleAssignSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前岗位的角色分配状态、候选项与提交流程 */
  roleAssign: UsePositionRoleAssignReturn
}

const { t } = useI18n()

/** 关闭抽屉时同步结束当前角色分配流程 */
const open = computed({
  get: () => props.roleAssign.open.value,
  set: (v) => {
    if (!v) {
      props.roleAssign.handleCloseSheet()
    }
  },
})

/** 标题包含目标岗位名称 */
const title = computed(() =>
  t('page.system.position.assignRoleTitle', { name: props.roleAssign.row.value?.name ?? '' }),
)
</script>

<template>
  <FormSheet
    v-model:open="open"
    :title="title"
    width="xl"
    content-class="col gap-base overflow-hidden p-base"
    :loading="props.roleAssign.submitting.value"
    @submit="props.roleAssign.handleSubmit"
  >
    <div class="flex shrink-0 items-start gap-tight rounded-md surface-muted border p-tight text-xs text-foreground">
      <HintIcon class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <p class="leading-relaxed">
        {{ t('page.system.position.assignRoleHint') }}
      </p>
    </div>

    <LoadingState v-if="props.roleAssign.loading.value" :rows="7" class="min-h-0 flex-1 rounded-md border p-base" />
    <OptionTransfer
      v-else
      fill
      :model-value="props.roleAssign.selectedRoleIds.value"
      :options="props.roleAssign.transferOptions.value"
      :source-title="t('transfer.available')"
      :target-title="t('transfer.assigned')"
      @update:model-value="props.roleAssign.handleSelectChange"
    />
  </FormSheet>
</template>
