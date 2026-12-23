<script setup lang="ts">
import type { CodeVariableParams } from '@panova/framework/service/api'
import { ChevronRight, Plus, Trash } from '@lucide/vue'
import { FormField, FormGrid } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { createInstanceKeyMap } from '@panova/utils/object'
import { useI18n } from 'vue-i18n'

// 业务变量声明，平台规则可增删改，租户规则只读展示
defineOptions({ name: 'CodeRuleVariableList' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 修改后的完整变量列表 */
  change: [variables: CodeVariableParams[]]
}>()

interface Props {
  /** 业务变量，名称为原始存储值 */
  variables: CodeVariableParams[]
  /** 是否只读，租户规则沿用平台规则 */
  readonly: boolean
}

const { t } = useI18n()

/** 为业务变量行保留稳定渲染键 */
const { keyOf: variableKey, carryKey: carryVariableKey } = createInstanceKeyMap<CodeVariableParams>()

/**
 * 修改某一行的字段
 *
 * @param index 行下标
 * @param patch 要覆盖的字段
 */
function updateRow(index: number, patch: Partial<CodeVariableParams>) {
  emit('change', props.variables.map((row, i) => i === index
    ? carryVariableKey(row, {
        ...row,
        ...patch,
      })
    : row))
}
</script>

<template>
  <Collapsible class="rounded-md border">
    <CollapsibleTrigger as-child>
      <Button type="button" variant="ghost" class="group h-control-spacious w-full justify-start gap-tight px-base font-semibold">
        <ChevronRight class="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        {{ t('page.system.codeRule.form.variables') }}
        <span class="text-caption-muted font-normal">{{ props.variables.length }}</span>
      </Button>
    </CollapsibleTrigger>
    <CollapsibleContent class="col gap-base border-t p-base">
      <p class="text-caption-muted">
        {{ props.readonly && props.variables.length === 0 ? t('page.system.codeRule.form.noVariables') : t('page.system.codeRule.form.variablesHint') }}
      </p>
      <div v-if="props.variables.length > 0" class="col gap-base">
        <div v-for="(variable, index) in props.variables" :key="variableKey(variable)" class="flex items-end gap-tight">
          <FormGrid class="min-w-0 flex-1">
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.form.variableCode')">
              <TextInput
                v-bind="control"
                :model-value="variable.code"
                :disabled="props.readonly"
                @update:model-value="(v) => updateRow(index, { code: String(v) })"
              />
            </FormField>
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.form.variableName')">
              <TextInput
                v-bind="control"
                :model-value="variable.name"
                :disabled="props.readonly"
                @update:model-value="(v) => updateRow(index, { name: String(v) })"
              />
            </FormField>
          </FormGrid>
          <ActionIconButton
            v-if="!props.readonly"
            :label="t('common.delete')"
            :tight="false"
            variant="destructive"
            @click="emit('change', props.variables.filter((_, i) => i !== index))"
          >
            <Trash class="size-4" aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>
      <div v-if="!props.readonly">
        <Button type="button" variant="ghost" size="sm" @click="emit('change', [...props.variables, { code: '', name: '' }])">
          <Plus class="size-4" aria-hidden="true" />
          {{ t('page.system.codeRule.form.addVariable') }}
        </Button>
      </div>
    </CollapsibleContent>
  </Collapsible>
</template>
