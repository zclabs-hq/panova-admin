<script setup lang="ts">
import type { DictExtraEntry } from '@panova/framework/lib/dict'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { Trash } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, getToneStyle, TONES } from '@panova/ui/lib/tone'
import { createInstanceKeyMap } from '@panova/utils/object'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 字典项扩展信息输入，扩展键来自数据字典下拉选项
defineOptions({ name: 'DictItemExtraInput' })

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  /** 任一扩展键值变化后回传完整列表 */
  (e: 'update:modelValue', value: DictExtraEntry[]): void
}>()

interface Props {
  /** 当前字典项的扩展键值条目 */
  modelValue: DictExtraEntry[]
  /** 可供选择的扩展键，通常由默认 key 与数据字典合并得到 */
  options: SelectOption[]
  /** 是否禁止新增、修改和删除扩展项 */
  disabled?: boolean
}

const { t } = useI18n()

/** 为字典扩展项保留稳定渲染键 */
const { keyOf: extraKey, carryKey: carryExtraKey } = createInstanceKeyMap<DictExtraEntry>()

/** 扩展键 color 的取值选项，即主题配色的六种色调，右侧显示写入 extra 的值 */
const toneOptions = computed<SelectOption[]>(() => TONES.map(tone => ({
  value: tone,
  label: t(`page.system.dict.tone.${tone}`),
  hint: tone,
  searchText: `${t(`page.system.dict.tone.${tone}`)} ${tone}`,
})))

/**
 * 颜色行的下拉选项，库里存了色调之外的旧值时放在最前，保证能看到原值
 *
 * @param value 当前颜色值
 * @returns 颜色下拉选项
 */
function buildToneOptions(value: string): SelectOption[] {
  const color = value.trim()

  return color.length > 0 && !toneOptions.value.some(option => option.value === color)
    ? [
        { value: color, label: color },
        ...toneOptions.value,
      ]
    : toneOptions.value
}

/**
 * 构造当前行可用的扩展键选项，避免同一个 key 被多行重复使用
 *
 * @param index 当前行索引
 * @returns 当前行可以选择的扩展键选项
 */
function buildExtraKeyOptions(index: number): SelectOption[] {
  // 1. 过滤掉已被其他行占用的扩展属性键
  const currentKey = props.modelValue[index]?.key.trim() ?? ''

  const usedKeys = new Set(
    props.modelValue
      .filter((_, rowIndex) => rowIndex !== index)
      .map(entry => entry.key.trim())
      .filter(Boolean),
  )

  const options = props.options.filter(option => !usedKeys.has(String(option.value)))

  // 2. 当前行已输入的自定义键不在预设候选中时，补在列表首位供回显
  const trimmedKey = currentKey.trim()

  if (
    trimmedKey.length > 0
    && !options.some(option => String(option.value) === trimmedKey)
  ) {
    return [
      { value: trimmedKey, label: trimmedKey },
      ...options,
    ]
  }

  return options
}

/** 各行可选的扩展键列表，避免模板重绘时按行重复过滤 */
const extraKeyOptionsList = computed(() => props.modelValue.map((_, index) => buildExtraKeyOptions(index)))

/** 颜色行对应的色调下拉选项 */
const toneOptionsList = computed(() => props.modelValue.map(entry => (
  entry.key.trim() === 'color'
    ? buildToneOptions(entry.value)
    : []
)))

/** 新增一行空的扩展键值条目 */
function handleAdd() {
  if (props.disabled)
    return

  emit('update:modelValue', [
    ...props.modelValue,
    { key: '', value: '' },
  ])
}

/**
 * 删除指定位置的扩展条目
 *
 * @param index 要删除的条目索引
 */
function handleRemove(index: number) {
  emit('update:modelValue', props.modelValue.filter((_, i) => i !== index))
}

/**
 * 更新指定条目的部分扩展信息
 * @param index 要更新的扩展项下标
 * @param patch 本次修改的扩展字段
 */
function updateEntry(index: number, patch: Partial<DictExtraEntry>) {
  emit('update:modelValue', props.modelValue.map((entry, i) => (
    i === index
      ? carryExtraKey(entry, {
          ...entry,
          ...patch,
        })
      : entry
  )))
}
</script>

<template>
  <div class="col gap-tight">
    <!-- 已填的扩展项：每行依次为序号、键下拉、值输入和删除按钮 -->
    <ul
      v-if="modelValue.length > 0"
      class="col gap-tight"
    >
      <li
        v-for="(entry, index) in modelValue"
        :key="extraKey(entry)"
        class="grid items-center gap-tight md:grid-cols-[2rem_minmax(0,12rem)_minmax(0,1fr)_2rem]"
      >
        <span
          class="row-center size-control shrink-0 rounded-md bg-muted text-label-muted"
          aria-hidden="true"
        >
          {{ index + 1 }}
        </span>
        <OptionSelect
          :model-value="entry.key"
          :options="extraKeyOptionsList[index]"
          :placeholder="t('page.system.dict.extraKeySelectPlaceholder')"
          :disabled="disabled"
          @update:model-value="(v) => updateEntry(index, { key: String(v) })"
        />
        <OptionSelect
          v-if="entry.key.trim() === 'color'"
          :model-value="entry.value"
          :options="toneOptionsList[index]"
          :placeholder="t('fields.selectPlaceholder', { label: t('page.system.dict.extraField.color') })"
          :disabled="disabled"
          @update:model-value="(v) => updateEntry(index, { value: v == null ? '' : String(v) })"
        >
          <template #option="{ option }">
            <span class="min-w-0 flex-auto">
              <span :class="cn(BADGE_BASE_CLASS, getToneStyle(String(option.value)).badge)">{{ option.label }}</span>
            </span>
            <span v-if="option.hint" class="min-w-0 shrink-[3] truncate font-mono text-caption-muted">{{ option.hint }}</span>
          </template>
        </OptionSelect>
        <TextInput
          v-else
          :model-value="entry.value"
          :disabled="disabled"
          :placeholder="t('page.system.dict.extraValuePlaceholder')"
          @update:model-value="(v) => updateEntry(index, { value: String(v) })"
        />
        <ActionIconButton
          :tight="false"
          variant="destructive"
          :disabled="disabled"
          :label="t('page.system.dict.removeExtra')"
          @click="handleRemove(index)"
        >
          <Trash aria-hidden="true" />
        </ActionIconButton>
      </li>
    </ul>

    <!-- 整条虚线按钮兼作空状态，没有扩展项时提示点击添加 -->
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="h-control w-full border-dashed font-normal text-muted-foreground"
      :disabled="disabled"
      @click="handleAdd"
    >
      {{ t(modelValue.length > 0 ? 'page.system.dict.addExtra' : 'page.system.dict.extraEmpty') }}
    </Button>
  </div>
</template>
