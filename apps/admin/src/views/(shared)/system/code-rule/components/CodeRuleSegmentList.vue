<script setup lang="ts">
import type { CodeDateFormatResult, CodeSegmentParams } from '@panova/framework/service/api'
import type { SelectOption, SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import { Plus } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { CODE_SEGMENT_TYPE, DICT_TYPE } from '@panova/framework/enums'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { createInstanceKeyMap } from '@panova/utils/object'
import { isEnumValue } from '@panova/utils/value'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { createSegment, DEFAULT_DATE_FORMAT } from '../shared/rule-form'
import CodeRuleMappingDialog from './CodeRuleMappingDialog.vue'
import CodeRuleSegmentRow from './CodeRuleSegmentRow.vue'

// 段列表，按编号顺序展示，支持排序、添加和删除
defineOptions({ name: 'CodeRuleSegmentList' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 修改后的完整段列表 */
  change: [segments: CodeSegmentParams[]]
}>()

interface Props {
  /** 当前段列表 */
  segments: CodeSegmentParams[]
  /** 日期段可选的格式 */
  dateFormats: CodeDateFormatResult[]
  /** 变量下拉项 */
  variableOptions: SelectOption<string>[]
  /** 是否按周重置 */
  weekly: boolean
}

const { t } = useI18n()

/** 段类型字典 */
const segmentTypeDict = useDict(DICT_TYPE.CODE_SEGMENT_TYPE)

/** 段类型选项，按字典排序 */
const segmentTypeOptions = segmentTypeDict.options

/** 对照表弹窗状态 */
const { state: mappingOpen, setTrue: showMapping, setValue: setMappingOpen } = useBoolean()

/** 正在编辑对照表的段下标 */
const mappingIndex = ref(-1)

/** 为各规则段保留稳定渲染键，避免拖拽或删除后复用错位 DOM */
const { keyOf: segmentKey, carryKey: carrySegmentKey } = createInstanceKeyMap<CodeSegmentParams>()

/**
 * 在末尾添加一个段，变量默认取第一个变量，日期优先 yyyyMMdd，其次第一个不限周的格式
 *
 * @param type 菜单选中的段类型，字典中有枚举之外的值时忽略
 */
function handleAdd(type: SelectOptionValue) {
  if (!isEnumValue(CODE_SEGMENT_TYPE, type)) {
    return
  }

  const format = props.dateFormats.find(item => item.code === DEFAULT_DATE_FORMAT)?.code
    ?? props.dateFormats.find(item => !item.weekOnly)?.code

  emit('change', [
    ...props.segments,
    createSegment(type, props.variableOptions[0]?.value, format),
  ])
}

/**
 * 修改某一段的字段
 *
 * @param index 段下标
 * @param patch 要覆盖的字段
 */
function handleChange(index: number, patch: Partial<CodeSegmentParams>) {
  emit('change', props.segments.map((segment, i) => i === index
    ? carrySegmentKey(segment, {
        ...segment,
        ...patch,
      })
    : segment))
}

/**
 * 打开某个映射段的对照表
 *
 * @param index 段下标
 */
function handleEditMapping(index: number) {
  mappingIndex.value = index
  showMapping()
}
</script>

<template>
  <div class="col gap-base">
    <p v-if="props.segments.length === 0" class="text-description-muted">
      {{ t('page.system.codeRule.segment.empty') }}
    </p>
    <VueDraggable
      v-else
      :model-value="props.segments"
      :animation="150"
      handle="[data-segment-drag]"
      class="col rounded-md border px-base"
      @update:model-value="(v: CodeSegmentParams[]) => emit('change', v)"
    >
      <CodeRuleSegmentRow
        v-for="(segment, index) in props.segments"
        :key="segmentKey(segment)"
        :segment="segment"
        :index="index"
        :date-formats="props.dateFormats"
        :variable-options="props.variableOptions"
        :weekly="props.weekly"
        @change="(patch) => handleChange(index, patch)"
        @remove="emit('change', props.segments.filter((_, i) => i !== index))"
        @edit-mapping="handleEditMapping(index)"
      />
    </VueDraggable>

    <div class="row-between flex-wrap gap-tight">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="ghost" size="sm">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.codeRule.segment.add') }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" class="w-72 max-w-viewport-shell">
          <DropdownMenuItem v-for="option in segmentTypeOptions" :key="String(option.value)" class="py-tight" @select="handleAdd(option.value)">
            <div class="col gap-0.5">
              <span class="font-medium">{{ option.label }}</span>
              <span class="text-caption-muted whitespace-normal">{{ segmentTypeDict.description(option.value) }}</span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <p v-if="props.segments.length > 1" class="text-caption-muted">
        {{ t('page.system.codeRule.segment.dragHint') }}
      </p>
    </div>

    <CodeRuleMappingDialog
      :open="mappingOpen"
      :mapping="props.segments[mappingIndex]?.mapping"
      @update:open="setMappingOpen"
      @confirm="(mapping) => handleChange(mappingIndex, { mapping })"
    />
  </div>
</template>
