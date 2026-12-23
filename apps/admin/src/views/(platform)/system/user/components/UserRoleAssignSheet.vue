<script setup lang="ts">
import type { UseUserRoleAssignReturn } from '../composables/useUserRoleAssign'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { OptionTransfer } from '@panova/ui/components/ui-ext/transfer'
import { getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 平台用户角色分配表单：左右穿梭选择角色，保存时用选中的全部角色覆盖原有角色
defineOptions({ name: 'UserRoleAssignSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前用户、可选角色和全量保存流程 */
  roleAssign: UseUserRoleAssignReturn
}

const { t } = useI18n()

/** 标题包含当前被授权用户名称 */
const title = computed(() =>
  t('page.system.user.assignRoleTitle', {
    name: getUserDisplayName(props.roleAssign.row.value),
  }),
)

/** 关闭抽屉时同步结束授权流程 */
const sheetOpen = computed({
  get: () => props.roleAssign.open.value,
  set: (value) => {
    if (!value) {
      props.roleAssign.handleCloseSheet()
    }
  },
})
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="title"
    :description="t('page.system.user.platformRoleSaveHint')"
    width="xl"
    content-class="col gap-base overflow-hidden p-base"
    :loading="props.roleAssign.submitting.value"
    :ok-disabled="props.roleAssign.loading.value || props.roleAssign.selectedIds.value.length === 0"
    @submit="props.roleAssign.handleSubmit"
  >
    <LoadingState v-if="props.roleAssign.loading.value" :rows="7" class="min-h-0 flex-1 rounded-md border p-base" />
    <OptionTransfer
      v-else
      fill
      :model-value="props.roleAssign.selectedIds.value"
      :options="props.roleAssign.roleOptions.value"
      :source-title="t('transfer.available')"
      :target-title="t('transfer.assigned')"
      :search-placeholder="t('page.system.user.platformRoleSearchPlaceholder')"
      @update:model-value="props.roleAssign.handleSelectChange"
    />
  </FormSheet>
</template>
