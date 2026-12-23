<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { FilterRuleDraft } from '../types'
import { Check, ChevronDown, GripVertical, Trash } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PopoverCommand } from '@panova/ui/components/ui-ext/popover-command'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { CommandEmpty, CommandGroup, CommandItem } from '@panova/ui/components/ui/command'
import { cn } from '@panova/ui/lib/cn'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectAdvancedFilterEditor } from '../composables/useAdvancedFilterEditor'
import { isFilterOperator } from '../operators'
import AdvancedFilterValue from './AdvancedFilterValue.vue'

// 高级筛选里一条规则：字段、操作符、值
defineOptions({ name: 'AdvancedFilterRule' })

const props = defineProps<{
  /** 当前规则草稿 */
  rule: FilterRuleDraft
}>()

const { t } = useI18n()

/** 筛选运算符字典 */
const operatorDict = useDict(DICT_TYPE.FILTER_OPERATOR)

/** 面板提供的草稿状态、编辑操作和替换用语 */
const { ctx, terms } = injectAdvancedFilterEditor()

/** 规则当前引用的字段配置 */
const field = computed(() => ctx.fields.value.find(item => item.fieldKey === props.rule.fieldKey))

/** 查询必填规则不能删除 */
const required = computed(() => field.value?.queryRequired === true)

/** 尚未选择字段的新规则 */
const pendingField = computed(() => props.rule.fieldKey.length === 0)

/** 当前规则对应的校验错误，未填值的提示可由调用方替换 */
const error = computed(() => {
  const message = ctx.validationErrors.value[props.rule.key]

  const enterValue = terms.value?.enterValue

  if (message == null || enterValue == null || field.value == null) {
    return message
  }

  // 未填值的提示换成调用方的说法，其他提示原样显示
  return ctx.missingValueKeys?.value.has(props.rule.key)
    ? enterValue(field.value.label)
    : message
})

/** 字段配置控制可选操作符，前端不自行放宽范围 */
const operatorOptions = computed<SelectOption[]>(() => (field.value?.allowedOperators ?? []).map(operator => ({
  label: operatorDict.label(operator),
  value: operator,
})))

/**
 * 选中字段后写回规则并关掉弹出层
 *
 * @param fieldKey 字段键
 * @param close 关闭弹出层
 */
function handleSelectField(fieldKey: string, close: () => void) {
  ctx.updateRuleField(props.rule.key, fieldKey)
  close()
}

/**
 * 只把有效操作符写回当前规则
 * @param value 操作符选择器返回的新值
 */
function handleOperatorChange(value: Nullable<string | number | boolean | ''>) {
  if (!isPresent(value)) {
    return
  }

  const operator = String(value)

  if (isFilterOperator(operator)) {
    ctx.updateRuleOperator(props.rule.key, operator)
  }
}
</script>

<template>
  <div
    :id="`advanced-filter-${props.rule.key}`"
    :class="cn(
      'grid grid-cols-[auto_minmax(0,1fr)] gap-tight rounded-md bg-background lg:grid-cols-[auto_minmax(10rem,1fr)_minmax(8rem,0.75fr)_minmax(12rem,1.5fr)]',
      error && 'border border-destructive/60 p-tight',
    )"
    data-filter-node
    :data-invalid="error != null ? true : undefined"
  >
    <div class="row gap-1 self-start lg:self-center">
      <Button
        data-filter-drag
        type="button"
        variant="ghost"
        size="icon-sm"
        class="cursor-grab text-muted-foreground active:cursor-grabbing"
        :aria-label="t('advancedFilter.dragRule')"
      >
        <GripVertical aria-hidden="true" />
      </Button>
      <ActionIconButton
        :label="t('advancedFilter.deleteRule')"
        :tight="false"
        variant="ghost"
        class="danger-action-state"
        :disabled="required"
        @click="ctx.removeNode(props.rule.key)"
      >
        <Trash aria-hidden="true" />
      </ActionIconButton>
    </div>

    <PopoverCommand
      :search-placeholder="t('advancedFilter.searchField')"
      content-class="w-72"
      :open-on-mount="props.rule.fieldKey.length === 0"
    >
      <template #trigger>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="h-control min-w-0 justify-between font-normal"
          :aria-invalid="error != null"
          :disabled="required"
        >
          <span
            :class="cn(
              'truncate',
              !pendingField && field == null && 'text-destructive',
              pendingField && 'text-muted-foreground',
            )"
          >
            {{ field?.label ?? (pendingField ? t('advancedFilter.selectField') : t('advancedFilter.invalidField')) }}
          </span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </template>
      <template #default="{ close }">
        <CommandEmpty>{{ t('advancedFilter.noMatchingFields') }}</CommandEmpty>
        <CommandGroup class="option-list p-0">
          <CommandItem
            v-for="item in ctx.fields.value"
            :key="item.fieldKey"
            :value="item.label"
            :disabled="item.queryRequired && item.fieldKey !== props.rule.fieldKey"
            class="select-option-row"
            @select="handleSelectField(item.fieldKey, close)"
          >
            <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
            <Check
              aria-hidden="true"
              :class="cn(
                'ml-auto shrink-0',
                item.fieldKey === props.rule.fieldKey ? 'opacity-100' : 'opacity-0',
              )"
            />
          </CommandItem>
        </CommandGroup>
      </template>
    </PopoverCommand>

    <OptionSelect
      v-if="!pendingField"
      :model-value="props.rule.operator"
      :options="operatorOptions"
      :placeholder="t('advancedFilter.selectOperator')"
      class="col-start-2 min-w-0 lg:col-auto"
      @update:model-value="handleOperatorChange"
    />

    <div v-if="!pendingField" class="col-start-2 col min-w-0 gap-1 lg:col-auto">
      <AdvancedFilterValue
        v-if="field"
        :rule="props.rule"
        :field="field"
        :options="ctx.getFieldOptions(field)"
        @change="value => ctx.updateRuleValue(props.rule.key, value)"
      />
      <span v-else class="text-xs text-destructive">{{ t('advancedFilter.invalidField') }}</span>
      <p v-if="error" class="text-xs text-destructive">
        {{ error }}
      </p>
    </div>
  </div>
</template>
