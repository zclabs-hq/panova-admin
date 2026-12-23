<script setup lang="ts">
import type { CodeDateFormatResult, CodeSegmentParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { GripVertical, Trash } from '@lucide/vue'
import { FormField } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { CODE_SEGMENT_TYPE, DICT_TYPE } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Switch } from '@panova/ui/components/ui/switch'
import { toNullableNumber } from '@panova/utils/value'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 编号组成的一行，左侧拖拽排序，右侧删除，字段修改通过事件交给列表
defineOptions({ name: 'CodeRuleSegmentRow' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 覆盖段的部分字段 */
  change: [patch: Partial<CodeSegmentParams>]
  /** 删除当前段 */
  remove: []
  /** 编辑当前映射段的对照表 */
  editMapping: []
}>()

interface Props {
  /** 当前段 */
  segment: CodeSegmentParams
  /** 段在列表中的下标 */
  index: number
  /** 日期段可选的格式 */
  dateFormats: CodeDateFormatResult[]
  /** 变量下拉项 */
  variableOptions: SelectOption<string>[]
  /** 是否按周重置，决定可选的日期格式 */
  weekly: boolean
}

const { t } = useI18n()

/** 段类型字典 */
const segmentTypeDict = useDict(DICT_TYPE.CODE_SEGMENT_TYPE)

/** 控件通过它关联左侧段名称 */
const segmentLabelId = useId()

/** 当前周期适用的格式，保留已选项以便发现不兼容配置 */
const formatOptions = computed<SelectOption<string>[]>(() => props.dateFormats
  .filter(format => format.code === props.segment.format || (props.weekly
    ? !format.coversYear
    : !format.weekOnly))
  .map(format => ({
    label: t(`page.system.codeRule.formatName.${format.code}`),
    hint: format.example,
    value: format.code,
  })))

/** 映射条数 */
const mappingCount = computed(() => Object.keys(props.segment.mapping ?? {}).length)

/** 是否需要选变量 */
const needsVariable = computed(() =>
  props.segment.type === CODE_SEGMENT_TYPE.VARIABLE || props.segment.type === CODE_SEGMENT_TYPE.MAPPING)
</script>

<template>
  <div class="border-b py-tight last:border-b-0">
    <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-tight">
      <span
        data-segment-drag
        class="row-center size-control cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
        role="img"
        :aria-label="t('page.system.codeRule.segment.drag')"
      >
        <GripVertical class="size-4" aria-hidden="true" />
      </span>

      <div class="grid min-w-0 items-center gap-base md:grid-cols-[7rem_minmax(0,1fr)]">
        <div class="row gap-tight text-title-compact">
          <span class="text-caption-muted font-normal">{{ props.index + 1 }}</span>
          <span :id="segmentLabelId">{{ segmentTypeDict.label(props.segment.type) }}</span>
        </div>
        <div class="flex min-w-0 flex-wrap items-start gap-tight">
          <FormField
            v-if="props.segment.type === CODE_SEGMENT_TYPE.TEXT"
            v-slot="{ control }"
            class="w-56 max-w-full"
          >
            <TextInput v-bind="control" :aria-labelledby="segmentLabelId" :model-value="props.segment.value" @update:model-value="(v) => emit('change', { value: String(v) })" />
          </FormField>

          <FormField
            v-if="props.segment.type === CODE_SEGMENT_TYPE.DATE"
            v-slot="{ control }"
            class="w-56 max-w-full"
          >
            <OptionSelect
              v-bind="control"
              :aria-labelledby="segmentLabelId"
              :model-value="props.segment.format"
              :options="formatOptions"
              content-class="w-72 max-w-viewport-shell"
              :placeholder="t('fields.selectPlaceholder', { label: t('page.system.codeRule.segment.format') })"
              @update:model-value="(v) => emit('change', { format: String(v ?? '') })"
            >
              <template v-if="props.weekly" #header>
                <p class="border-b px-base py-tight text-caption-muted whitespace-normal">
                  {{ t('page.system.codeRule.segment.weekFormatHint') }}
                </p>
              </template>
            </OptionSelect>
          </FormField>

          <template v-if="props.segment.type === CODE_SEGMENT_TYPE.SEQUENCE">
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.segment.length')">
              <TextInput
                v-bind="control"
                class="w-20"
                type="number"
                :clearable="false"
                :min="1"
                :model-value="props.segment.length ?? ''"
                @update:model-value="(v) => emit('change', { length: toNullableNumber(v) ?? undefined })"
              />
            </FormField>
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.segment.start')">
              <TextInput
                v-bind="control"
                class="w-24"
                type="number"
                :clearable="false"
                :min="1"
                :model-value="props.segment.start ?? ''"
                @update:model-value="(v) => emit('change', { start: toNullableNumber(v) ?? undefined })"
              />
            </FormField>
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.segment.step')">
              <TextInput
                v-bind="control"
                class="w-20"
                type="number"
                :clearable="false"
                :min="1"
                :model-value="props.segment.step ?? ''"
                @update:model-value="(v) => emit('change', { step: toNullableNumber(v) ?? undefined })"
              />
            </FormField>
            <FormField v-slot="{ control }" :label="t('page.system.codeRule.segment.padding')" class="w-16">
              <div class="row h-control">
                <Switch v-bind="control" :model-value="props.segment.padding" @update:model-value="(v) => emit('change', { padding: v === true })" />
              </div>
            </FormField>
          </template>

          <FormField v-if="needsVariable" v-slot="{ control }" :label="t('page.system.codeRule.segment.variable')" class="w-44 max-w-full">
            <OptionSelect
              v-bind="control"
              :model-value="props.segment.variable"
              :options="props.variableOptions"
              :placeholder="t('fields.selectPlaceholder', { label: t('page.system.codeRule.segment.variable') })"
              @update:model-value="(v) => emit('change', { variable: String(v ?? '') })"
            />
          </FormField>

          <FormField
            v-if="props.segment.type === CODE_SEGMENT_TYPE.VARIABLE"
            v-slot="{ control }"
            :label="t('page.system.codeRule.segment.truncateLength')"
          >
            <TextInput
              v-bind="control"
              class="w-28"
              type="number"
              :clearable="false"
              :min="1"
              :placeholder="t('page.system.codeRule.segment.truncateNone')"
              :model-value="props.segment.truncateLength ?? ''"
              @update:model-value="(v) => emit('change', { truncateLength: toNullableNumber(v) ?? undefined })"
            />
          </FormField>

          <FormField v-if="props.segment.type === CODE_SEGMENT_TYPE.MAPPING" v-slot="{ control }" :label="t('page.system.codeRule.mapping.table')" class="w-44 max-w-full">
            <Button v-bind="control" type="button" variant="outline" size="sm" class="w-full justify-start" @click="emit('editMapping')">
              {{ mappingCount > 0 ? t('page.system.codeRule.mapping.summary', { count: mappingCount }) : t('page.system.codeRule.mapping.empty') }}
            </Button>
          </FormField>
        </div>
      </div>

      <ActionIconButton
        :label="t('common.delete')"
        :tight="false"
        variant="destructive"
        @click="emit('remove')"
      >
        <Trash class="size-4" aria-hidden="true" />
      </ActionIconButton>
    </div>
  </div>
</template>
