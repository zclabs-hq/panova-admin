<script setup lang="ts">
import type { UseCodeRuleSequenceReturn } from '../composables/useCodeRuleSequence'
import { Plus, Trash } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { toNullableNumber } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { isSequenceRowDirty } from '../composables/useCodeRuleSequence'

// 设置流水值弹窗，已有计数行只能调大，也可添加新计数键，提交有修改的行
defineOptions({ name: 'CodeRuleSequenceDialog' })

const props = defineProps<Props>()

interface Props {
  /** 设置流水值状态 */
  sequence: UseCodeRuleSequenceReturn
}

const { t } = useI18n()

/** 标题，含规则名称 */
const title = computed(() => t('page.system.codeRule.sequence.title', {
  name: props.sequence.rule.value?.displayName ?? '',
}))

/** 说明，只能调大及流水值含义 */
const description = computed(() => `${t('page.system.codeRule.sequence.onlyIncrease')} ${t('page.system.codeRule.sequence.meaning')}`)
</script>

<template>
  <FormDialog
    :open="props.sequence.open.value"
    :title="title"
    :description="description"
    width="xl"
    :loading="props.sequence.submitting.value"
    :ok-disabled="!props.sequence.hasChanges.value"
    :ok-text="t('common.save')"
    @update:open="open => !open && props.sequence.handleCloseDialog()"
    @submit="props.sequence.handleSubmit"
  >
    <div class="col gap-base">
      <LoadingState v-if="props.sequence.loading.value && props.sequence.rows.value.length === 0" :rows="4" />
      <p v-else-if="props.sequence.rows.value.length === 0" class="text-description-muted">
        {{ t('page.system.codeRule.sequence.empty') }}
      </p>

      <div v-for="(row, index) in props.sequence.rows.value" :key="index" class="flex flex-wrap items-end gap-tight">
        <FormField v-if="props.sequence.hasPeriod.value" v-slot="{ control }" :label="t('page.system.codeRule.sequence.period')" class="w-36">
          <TextInput
            v-bind="control"
            :disabled="row.existing"
            :placeholder="props.sequence.periodPlaceholder.value"
            :model-value="row.periodValue"
            @update:model-value="(v) => props.sequence.updateRow(index, { periodValue: String(v) })"
          />
        </FormField>
        <FormField
          v-for="code in props.sequence.dimensionCodes.value"
          :key="code"
          v-slot="{ control }"
          :label="props.sequence.dimensionLabel(code)"
          class="w-36"
        >
          <TextInput
            v-bind="control"
            :disabled="row.existing"
            :model-value="row.dimensions[code] ?? ''"
            @update:model-value="(v) => props.sequence.updateRow(index, { dimensions: { ...row.dimensions, [code]: String(v) } })"
          />
        </FormField>
        <FormField v-slot="{ control }" :label="t('page.system.codeRule.sequence.currentValue')" class="w-36">
          <TextInput
            v-bind="control"
            type="number"
            :min="row.originalValue ?? 0"
            :model-value="row.currentValue ?? ''"
            @update:model-value="(v) => props.sequence.updateRow(index, { currentValue: toNullableNumber(v) })"
          />
        </FormField>
        <FormField v-if="row.nextCode && !isSequenceRowDirty(row)" :label="t('page.system.codeRule.sequence.nextCode')" class="min-w-0 flex-1">
          <p class="row h-control font-mono text-description-muted break-all">
            {{ row.nextCode }}
          </p>
        </FormField>
        <ActionIconButton
          v-if="!row.existing"
          :label="t('common.delete')"
          :tight="false"
          variant="destructive"
          @click="props.sequence.removeRow(index)"
        >
          <Trash class="size-4" aria-hidden="true" />
        </ActionIconButton>
      </div>

      <div>
        <Button type="button" variant="ghost" size="sm" @click="props.sequence.addRow">
          <Plus class="size-4" aria-hidden="true" />
          {{ t('page.system.codeRule.sequence.addRow') }}
        </Button>
      </div>
    </div>
  </FormDialog>
</template>
