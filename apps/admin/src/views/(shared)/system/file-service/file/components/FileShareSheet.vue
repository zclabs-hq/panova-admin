<script setup lang="ts">
import type { FilePageState } from '../composables/useFilePage'
import type { ShareDurationUnit } from '../shared'
import { FormField, FormSheet } from '@panova/framework/components/form'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { InputGroupSelect } from '@panova/ui/components/ui-ext/input-group'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup, InputGroupInput } from '@panova/ui/components/ui/input-group'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatShareDuration,
  SHARE_DURATION_PRESETS,
  SHARE_DURATION_UNITS,
  shareDurationUnitOf,
} from '../shared'

// 文件分享链接创建抽屉
defineOptions({ name: 'FileShareSheet' })

const props = defineProps<{
  /** 文件管理页的状态和操作 */
  ctx: FilePageState
}>()

const { t } = useI18n()

/** 页面状态，组件内不会替换 */
const ctx = props.ctx

/** 自定义时长当前使用的单位 */
const unit = shallowRef<ShareDurationUnit>(shareDurationUnitOf(ctx.duration.value))

/**
 * 按数量填入文案，并选择英文的单数或复数形式
 * @param key 文案键
 * @param count 数量
 */
function plural(key: string, count: number) {
  return t(key, { n: count }, count)
}

/** 不超过当前存储上限的常用时长 */
const presets = computed(() => SHARE_DURATION_PRESETS
  .filter(seconds => seconds <= ctx.shareLimit.value)
  .map(seconds => ({
    seconds,
    label: formatShareDuration(plural, seconds),
  })))

/** 时长单位下拉选项 */
const unitOptions = computed(() => SHARE_DURATION_UNITS.map(item => ({
  value: item.key,
  label: t(`file.durationUnitNames.${item.key}`),
})))

/** 自定义时长的数值，按当前单位换算为秒 */
const customValue = computed({
  get: () => ctx.duration.value / unit.value.seconds,
  set: (value) => {
    ctx.duration.value = Math.round(Number(value) * unit.value.seconds)
  },
})

/**
 * 切换单位时保留输入的数字，例如将 1 小时改为 1 天
 * @param key 新单位
 */
function changeUnit(key: unknown) {
  const previousValue = customValue.value

  unit.value = SHARE_DURATION_UNITS.find(item => item.key === key) ?? unit.value
  customValue.value = previousValue
}

/**
 * 选择常用时长后，同步更新自定义时长的数字和单位
 * @param seconds 时长秒数
 */
function choosePreset(seconds: number) {
  unit.value = shareDurationUnitOf(seconds)
  ctx.duration.value = seconds
}

/** 时长是否为正整数秒且不超过上限 */
const durationValid = computed(() => Number.isInteger(ctx.duration.value)
  && ctx.duration.value >= 1 && ctx.duration.value <= ctx.shareLimit.value)

// 每次打开时根据当前分享时长选择单位
watch(ctx.shareOpen, (open) => {
  if (open)
    unit.value = shareDurationUnitOf(ctx.duration.value)
})
</script>

<template>
  <FormSheet
    :open="ctx.shareOpen.value" :title="t('file.share')" width="sm" :loading="ctx.sharing.value"
    :ok-text="t('file.createLink')" :ok-disabled="!durationValid"
    @update:open="open => !open && ctx.handleCloseShareSheet()"
    @submit="ctx.handleSubmitShare"
  >
    <div class="col gap-base">
      <p class="wrap-break-words">
        {{ ctx.shareFile.value?.originalName }}
      </p>
      <FormField
        v-slot="{ control }" :label="t('file.duration')"
        :hint="t('file.maxDuration', { duration: formatShareDuration(plural, ctx.shareLimit.value) })"
      >
        <div class="col gap-tight">
          <div class="row flex-wrap gap-tight" role="group" :aria-label="t('file.durationPresets')">
            <Button
              v-for="preset in presets" :key="preset.seconds" type="button" variant="outline" size="sm"
              :class="ctx.duration.value === preset.seconds && 'border-primary bg-selection text-selection-foreground hover:bg-selection hover:text-selection-foreground'"
              :aria-pressed="ctx.duration.value === preset.seconds"
              @click="choosePreset(preset.seconds)"
            >
              {{ preset.label }}
            </Button>
          </div>
          <InputGroup>
            <InputGroupInput
              v-bind="control" v-model="customValue" type="number" min="1" step="1"
              :aria-label="t('file.customDuration')"
            />
            <InputGroupSelect
              :model-value="unit.key" :options="unitOptions" variant="field" :clearable="false"
              :aria-label="t('file.durationUnit')" @update:model-value="changeUnit"
            />
          </InputGroup>
        </div>
      </FormField>
      <FormField
        v-if="ctx.shareResult.value" v-slot="{ control }" :label="t('file.link')"
        :hint="`${t('file.expiresAt')} ${formatDateTime(ctx.shareResult.value.expiresAt)}`"
      >
        <TextInput v-bind="control" :model-value="ctx.shareResult.value.url" readonly autocomplete="off" />
      </FormField>
      <p class="text-description-muted">
        {{ t('file.shareNotice') }}
      </p>
    </div>
  </FormSheet>
</template>
