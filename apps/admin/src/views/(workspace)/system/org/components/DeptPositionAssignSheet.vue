<script setup lang="ts">
import type { OrgDeptPageCtx } from '../composables/useOrgPage'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { OptionTransfer } from '@panova/ui/components/ui-ext/transfer'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 部门岗位分配侧边抽屉
defineOptions({ name: 'DeptPositionAssignSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前部门、岗位候选与绑定提交操作 */
  ctx: OrgDeptPageCtx
}

const { t } = useI18n()

/** 岗位分配流程与目标组织 */
const { positionAssign, selectedOrg } = props.ctx

/** 部门岗位分配抽屉的标题 */
const title = computed(() => t('page.system.org.assignDeptPositionTitle'))

/** 关闭抽屉时同步结束当前岗位分配流程 */
const open = computed({
  get: () => positionAssign.open.value,
  set: (v) => {
    if (!v) {
      positionAssign.handleCloseSheet()
    }
  },
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :title="title"
    :description="t('page.system.org.assignDeptPositionDesc')"
    width="xl"
    content-class="col gap-base overflow-hidden p-base"
    :loading="positionAssign.submitting.value"
    @submit="positionAssign.handleSubmit"
  >
    <div class="grid shrink-0 grid-cols-2 gap-base rounded-lg surface-subtle p-base">
      <div class="col min-w-0 gap-1">
        <p class="text-label-muted">
          {{ t('page.system.org.assignDeptPositionCompany') }}
        </p>
        <h3 class="truncate text-title-compact">
          {{ toDisplayText(selectedOrg?.name) }}
        </h3>
      </div>
      <div class="col min-w-0 gap-1">
        <p class="text-label-muted">
          {{ t('page.system.org.assignDeptPositionDept') }}
        </p>
        <h3 class="truncate text-title-compact">
          {{ toDisplayText(positionAssign.selectedDept.value?.name) }}
        </h3>
      </div>
    </div>

    <LoadingState v-if="positionAssign.loading.value" :rows="8" class="min-h-0 flex-1 rounded-md border p-base" />

    <OptionTransfer
      v-else
      v-model="positionAssign.selectedPositionIds.value"
      fill
      :options="positionAssign.transferOptions.value"
      :source-title="t('transfer.available')"
      :target-title="t('transfer.assigned')"
    />
  </FormSheet>
</template>
