<script setup lang="ts">
import type { TenantQuotaType } from '@panova/framework/enums'
import type { TenantQuotaValues, TenantUsageResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { Component } from 'vue'
import type { TenantQuotaField, TenantQuotaMode } from '../types'
import { HardDrive, Mail, MessageSquare, Users } from '@lucide/vue'
import { TENANT_QUOTA_TYPE } from '@panova/framework/enums'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed, reactive, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTenantQuota, quotaMode, STORAGE_UNITS, TENANT_QUOTA_FIELDS, UNLIMITED_QUOTA } from '../utils/quota-values'
import TenantQuotaLimitInput from './TenantQuotaLimitInput.vue'
import TenantQuotaMeter from './TenantQuotaMeter.vue'

// 配额编辑：含用量时以 2x2 卡片分块展示，无用量时以紧凑列表展示；切换模式保持行高稳定不跳动
defineOptions({ name: 'TenantQuotaFields' })

const props = withDefaults(defineProps<{
  /** 已设置的额度，缺少键时继承套餐或不限 */
  modelValue: TenantQuotaValues
  /** 套餐默认额度，传入时允许继承 */
  defaults?: TenantQuotaValues
  /** 当前用量，传入时以卡片形式展示用量与进度 */
  usage?: TenantUsageResult[]
  /** 禁止编辑 */
  disabled?: boolean
}>(), { disabled: false })

const emit = defineEmits<{
  /** 更新后的完整额度配置 */
  'update:modelValue': [value: TenantQuotaValues]
}>()

const { t } = useI18n()

/** 控件 ID 前缀 */
const id = useId()

/** 配额类型对应的语义图标 */
const QUOTA_ICONS: Readonly<Record<TenantQuotaType, Component>> = Object.freeze({
  [TENANT_QUOTA_TYPE.MEMBER_COUNT]: Users,
  [TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES]: HardDrive,
  [TENANT_QUOTA_TYPE.SMS_MONTHLY]: MessageSquare,
  [TENANT_QUOTA_TYPE.EMAIL_MONTHLY]: Mail,
})

/** 有套餐默认值时才提供继承选项 */
const inheritable = computed(() => props.defaults !== undefined)

/** 传入用量时使用卡片网格展示，未传入时使用紧凑列表 */
const cardLayout = computed(() => (props.usage?.length ?? 0) > 0)

/** 切换为不限或继承前填过的数值，切回限额时恢复 */
const lastLimited = reactive<TenantQuotaValues>({})

/** 存储额度的显示单位，切换只改变显示 */
const storageUnit = ref<keyof typeof STORAGE_UNITS>('GiB')

/** 按编码查找用量 */
const usageByCode = computed(() => new Map((props.usage ?? []).map(row => [row.code, row])))

/** 额度方式选项 */
const modeOptions = computed<SelectOption<TenantQuotaMode>[]>(() => {
  const options: SelectOption<TenantQuotaMode>[] = [
    {
      value: 'limited',
      label: t('tenantQuota.limited'),
    },
    {
      value: 'unlimited',
      label: t('tenantQuota.unlimited'),
    },
  ]

  return inheritable.value
    ? [
        {
          value: 'inherit',
          label: t('tenantQuota.inherit'),
        },
        ...options,
      ]
    : options
})

watch(() => props.modelValue, (values) => {
  for (const [code, value] of Object.entries(values)) {
    if (Number.isSafeInteger(value) && value >= 0)
      lastLimited[code] = value
  }
}, { immediate: true, deep: true })

/**
 * 当前编辑方式
 * @param field 配额项目
 */
function mode(field: TenantQuotaField): TenantQuotaMode {
  return quotaMode(props.modelValue, field.code, inheritable.value)
}

/**
 * 输入框的单位倍率，只有存储额度需要换算
 * @param field 配额项目
 */
function scale(field: TenantQuotaField): number {
  return field.code === TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES
    ? STORAGE_UNITS[storageUnit.value]
    : 1
}

/**
 * 切换方式，切回限额时依次取之前填过的值、套餐值或 0
 * @param field 配额项目
 * @param value 新的编辑方式
 */
function changeMode(field: TenantQuotaField, value: TenantQuotaMode) {
  const next = { ...props.modelValue }

  if (value === 'inherit')
    delete next[field.code]
  else if (value === 'unlimited')
    next[field.code] = UNLIMITED_QUOTA
  else
    next[field.code] = lastLimited[field.code] ?? Math.max(0, props.defaults?.[field.code] ?? 0)
  emit('update:modelValue', next)
}

/**
 * 输入值换算为实际额度，空值保留为 NaN 交给校验提示
 * @param field 配额项目
 * @param value 输入内容
 */
function changeAmount(field: TenantQuotaField, value: string | number) {
  const amount = value === ''
    ? Number.NaN
    : Number(value) * scale(field)

  emit('update:modelValue', {
    ...props.modelValue,
    [field.code]: scale(field) > 1
      ? Math.round(amount)
      : amount,
  })
}

/**
 * 输入框按所选单位显示
 * @param field 配额项目
 */
function displayAmount(field: TenantQuotaField): string | number {
  const value = props.modelValue[field.code]

  return Number.isFinite(value) && value >= 0
    ? value / scale(field)
    : ''
}

/**
 * 继承或不限时显示的生效额度
 * @param field 配额项目
 */
function effectiveText(field: TenantQuotaField): string {
  return mode(field) === 'inherit'
    ? formatTenantQuota(t, field.code, props.defaults?.[field.code] ?? UNLIMITED_QUOTA)
    : t('tenantQuota.unlimited')
}

/**
 * 套餐默认额度的展示文本，用于卡片副标题对照
 * @param field 配额项目
 */
function planDefaultText(field: TenantQuotaField): string {
  const value = formatTenantQuota(t, field.code, props.defaults?.[field.code] ?? UNLIMITED_QUOTA)

  return t('tenantQuota.planDefault', { value })
}

/**
 * 限额必须是 0 或正整数，返回错误提示或空串
 * @param field 配额项目
 */
function amountError(field: TenantQuotaField): string {
  const value = props.modelValue[field.code]

  return mode(field) === 'limited' && !(Number.isSafeInteger(value) && value >= 0)
    ? t('tenantQuota.amountInvalid')
    : ''
}

/**
 * 额度无进度条时（不限，或 0 额度且无用量）展示浅色占位轨，保持卡片高度恒定
 * @param field 配额项目
 * @param used 当前已用量
 */
function showPlaceholderTrack(field: TenantQuotaField, used: number): boolean {
  const limit = draftLimit(field)

  return limit === UNLIMITED_QUOTA || (limit === 0 && used <= 0)
}

/**
 * 草稿生效额度，用于和用量对比
 * @param field 配额项目
 */
function draftLimit(field: TenantQuotaField): number {
  return props.modelValue[field.code] ?? props.defaults?.[field.code] ?? UNLIMITED_QUOTA
}

/**
 * 计算有限额度时的已用百分比文本，不限时返回不限文案
 * @param field 配额项目
 * @param used 当前已用量
 */
function usageRatioText(field: TenantQuotaField, used: number): string {
  const limit = draftLimit(field)

  if (limit === UNLIMITED_QUOTA)
    return t('tenantQuota.unlimited')
  if (limit <= 0) {
    return used > 0
      ? '100%'
      : '0%'
  }
  return `${Math.round((used / limit) * 100)}%`
}

/** 预计算的配额展示行，把模式、校验、额度文本与用量状态收拢到脚本中 */
const fieldRows = computed(() => TENANT_QUOTA_FIELDS.map((field) => {
  const usage = usageByCode.value.get(field.code)

  const currentMode = mode(field)

  const limit = draftLimit(field)

  const error = amountError(field)

  const label = t(field.labelKey)

  return {
    field,
    label,
    icon: QUOTA_ICONS[field.code],
    inputId: `${id}-${field.code}`,
    labelId: `${id}-${field.code}-label`,
    errorId: `${id}-${field.code}-error`,
    mode: currentMode,
    modeAriaLabel: t('tenantQuota.modeFor', { name: label }),
    overridden: inheritable.value && currentMode !== 'inherit',
    planDefault: planDefaultText(field),
    displayAmount: displayAmount(field),
    effectiveText: effectiveText(field),
    error,
    limit,
    usage: usage
      ? {
          used: usage.used,
          period: usage.period,
          usedText: formatTenantQuota(t, field.code, usage.used),
          limitText: formatTenantQuota(t, field.code, limit),
          ratioText: usageRatioText(field, usage.used),
          placeholderTrack: showPlaceholderTrack(field, usage.used),
        }
      : undefined,
  }
}))
</script>

<template>
  <div class="@container">
    <!-- 含用量：2x2 卡片布局，标题/用量/配置三层固定对齐，切换模式不跳高 -->
    <ul v-if="cardLayout" class="grid gap-base @3xl:grid-cols-2">
      <li
        v-for="row in fieldRows"
        :key="row.field.code"
        :class="cn(
          'col justify-between gap-base rounded-lg surface-raised p-base transition-colors',
          row.overridden && 'border-primary/40',
        )"
      >
        <div class="row-between flex-wrap gap-tight">
          <div class="row min-w-0 gap-tight">
            <span class="row-center size-control shrink-0 rounded-md bg-muted text-muted-foreground" aria-hidden="true">
              <component :is="row.icon" class="size-4" />
            </span>
            <div class="col min-w-0 gap-0.5">
              <div class="row min-w-0 gap-1.5">
                <span :id="row.labelId" class="truncate text-sm font-medium">{{ row.label }}</span>
                <span v-if="row.overridden" class="shrink-0" :class="[BADGE_BASE_CLASS, TONE_CLASS.primary]">
                  {{ t('tenantQuota.overridden') }}
                </span>
              </div>
              <span class="truncate text-caption-muted">
                <template v-if="row.usage?.period">
                  {{ row.usage.period }} · {{ row.planDefault }}
                </template>
                <template v-else>
                  {{ row.planDefault }}
                </template>
              </span>
            </div>
          </div>

          <SegmentedButtonGroup
            :model-value="row.mode"
            :options="modeOptions"
            :disabled="props.disabled"
            :aria-label="row.modeAriaLabel"
            @update:model-value="value => changeMode(row.field, value)"
          />
        </div>

        <div v-if="row.usage" class="col gap-1">
          <TenantQuotaMeter
            :code="row.field.code"
            :used="row.usage.used"
            :limit="row.limit"
            :period="row.usage.period"
            hide-exceeded-hint
          >
            <template #summary="{ tone }">
              <div class="row-between gap-base">
                <div class="flex min-w-0 items-baseline gap-1.5">
                  <span
                    :class="cn(
                      'text-lg font-semibold',
                      tone === 'destructive' ? 'text-destructive' : tone === 'warning' ? 'text-warning' : 'text-foreground',
                    )"
                  >
                    {{ row.usage.usedText }}
                  </span>
                  <span class="truncate text-caption-muted">
                    / {{ row.usage.limitText }}
                  </span>
                </div>
                <span
                  :class="cn(
                    'min-w-0 truncate',
                    tone === 'destructive'
                      ? 'text-xs font-medium text-destructive'
                      : tone === 'warning'
                        ? 'text-xs font-medium text-warning'
                        : 'text-label-muted',
                  )"
                >
                  {{ tone === 'destructive'
                    ? t('tenantQuota.exceeded')
                    : row.usage.ratioText }}
                </span>
              </div>
            </template>
          </TenantQuotaMeter>

          <!-- 无进度条时补一条等高浅轨，保持同行卡片视觉基线齐平 -->
          <div
            v-if="row.usage.placeholderTrack"
            class="h-1.5 rounded-full bg-muted/50"
            aria-hidden="true"
          />
        </div>

        <!-- 底部配置槽内部恒定单行控件高度，继承/限额/不限切换及红字校验均在同行展示、零跳动 -->
        <div class="row-between gap-base border-t pt-tight">
          <span
            v-if="row.error"
            :id="row.errorId"
            role="alert"
            class="min-w-0 truncate text-xs text-destructive"
          >
            {{ row.error }}
          </span>
          <span v-else class="shrink-0 text-label-muted">
            {{ t('tenantQuota.limitLabel') }}
          </span>
          <div v-if="row.mode === 'limited'" class="w-44 max-w-full shrink-0">
            <TenantQuotaLimitInput
              v-model:storage-unit="storageUnit"
              :field="row.field"
              :input-id="row.inputId"
              :labelled-by="row.labelId"
              :error-id="row.error ? row.errorId : undefined"
              :model-value="row.displayAmount"
              :disabled="props.disabled"
              @update:model-value="value => changeAmount(row.field, value)"
            />
          </div>
          <span v-else class="row h-control justify-end text-description-muted">
            {{ row.effectiveText }}
          </span>
        </div>
      </li>
    </ul>

    <!-- 无用量（套餐编辑等窄栏表单）：标题与分段按钮同行，下方固定高度配置行，不挤压输入框且零跳动 -->
    <ul v-else class="col divide-y">
      <li
        v-for="row in fieldRows"
        :key="row.field.code"
        class="col gap-tight py-tight first:pt-0 last:pb-0"
      >
        <div class="row-between gap-tight">
          <div class="row min-w-0 gap-tight">
            <component :is="row.icon" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span :id="row.labelId" class="truncate text-sm font-medium">{{ row.label }}</span>
            <span
              v-if="row.error"
              :id="row.errorId"
              role="alert"
              class="min-w-0 truncate text-xs text-destructive"
            >
              {{ row.error }}
            </span>
          </div>
          <SegmentedButtonGroup
            :model-value="row.mode"
            :options="modeOptions"
            :disabled="props.disabled"
            :aria-label="row.modeAriaLabel"
            @update:model-value="value => changeMode(row.field, value)"
          />
        </div>

        <TenantQuotaLimitInput
          v-if="row.mode === 'limited'"
          v-model:storage-unit="storageUnit"
          :field="row.field"
          :input-id="row.inputId"
          :labelled-by="row.labelId"
          :error-id="row.error ? row.errorId : undefined"
          :model-value="row.displayAmount"
          :disabled="props.disabled"
          @update:model-value="value => changeAmount(row.field, value)"
        />
        <div v-else class="row-between h-control rounded-md surface-dashed px-tight text-description-muted">
          <span class="text-caption-muted">{{ t('tenantQuota.limitLabel') }}</span>
          <span>{{ row.effectiveText }}</span>
        </div>
      </li>
    </ul>
  </div>
</template>
