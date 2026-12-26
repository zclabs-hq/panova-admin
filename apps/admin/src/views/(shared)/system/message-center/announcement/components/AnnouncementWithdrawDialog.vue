<script setup lang="ts">
import type { UseAnnouncementWithdrawReturn } from '../composables/useAnnouncementWithdraw'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { Textarea } from '@panova/ui/components/ui-ext/input'
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { WITHDRAW_REASON_MAX } from '../composables/useAnnouncementWithdraw'

// 撤回公告：说明影响并填写原因
defineOptions({ name: 'AnnouncementWithdrawDialog' })

const props = defineProps<Props>()

interface Props {
  /** 撤回状态 */
  withdraw: UseAnnouncementWithdrawReturn
}

const { t } = useI18n()

/** 撤回原因输入框标识 */
const reasonFieldId = useId()
</script>

<template>
  <FormDialog
    :open="props.withdraw.open.value"
    :title="t('page.system.announcement.withdraw')"
    :description="t('page.system.announcement.withdrawHint', { name: props.withdraw.target.value?.title ?? '' })"
    :loading="props.withdraw.submitting.value"
    :ok-disabled="props.withdraw.reason.value.trim() === ''"
    @update:open="open => !open && props.withdraw.handleCloseDialog()"
    @submit="props.withdraw.handleSubmit"
  >
    <FormField :id="reasonFieldId" v-slot="{ control }" :label="t('page.system.announcement.withdrawReason')" required>
      <Textarea
        v-bind="control"
        :model-value="props.withdraw.reason.value"
        rows="3"
        :maxlength="WITHDRAW_REASON_MAX"
        @update:model-value="(v) => props.withdraw.setReason(String(v ?? ''))"
      />
    </FormField>
  </FormDialog>
</template>
