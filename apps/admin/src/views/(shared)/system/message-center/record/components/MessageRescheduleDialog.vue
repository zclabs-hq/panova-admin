<script setup lang="ts">
import type { UseMessageRescheduleReturn } from '../composables/useMessageReschedule'
import { FormDateTimePicker, FormDialog, FormField } from '@panova/framework/components/form'
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMessageRecordTitle } from '../shared/record-title'

// 修改手动预约的发送时间：只换时间，范围和正文保持创建时的内容
defineOptions({ name: 'MessageRescheduleDialog' })

const props = defineProps<Props>()

interface Props {
  /** 修改发送时间的状态 */
  reschedule: UseMessageRescheduleReturn
}

const { t } = useI18n()

/** 发送时间输入框标识 */
const sendAtFieldId = useId()
</script>

<template>
  <FormDialog
    :open="props.reschedule.open.value"
    :title="t('page.system.messageRecord.reschedule')"
    :description="t('page.system.messageRecord.rescheduleHint', {
      name: props.reschedule.target.value ? getMessageRecordTitle(props.reschedule.target.value) : '',
    })"
    :loading="props.reschedule.submitting.value"
    :ok-disabled="props.reschedule.sendAt.value === ''"
    @update:open="open => !open && props.reschedule.handleCloseDialog()"
    @submit="props.reschedule.handleSubmit"
  >
    <FormField :id="sendAtFieldId" v-slot="{ control }" :label="t('page.system.messageRecord.column.sendAt')" required>
      <FormDateTimePicker
        v-bind="control"
        :model-value="props.reschedule.sendAt.value"
        @update:model-value="props.reschedule.setSendAt"
      />
    </FormField>
  </FormDialog>
</template>
