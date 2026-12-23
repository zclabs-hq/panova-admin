<script setup lang="ts">
import type { PreferenceSectionProps } from '../../composables/usePreferenceFieldGate'
import { APP_SIZES, RADIUS_OPTIONS } from '@panova/framework/constants/theme'
import { FONT_WEIGHT_MODES, isFontFamily } from '@panova/framework/constants/typography'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalFonts } from '../../composables/useLocalFonts'
import { usePreferenceFieldGate } from '../../composables/usePreferenceFieldGate'
import PreferenceFieldRow from '../PreferenceFieldRow.vue'

// 系统设置与个人中心共用的界面尺寸、字体、字重和圆角控件
defineOptions({ name: 'LayoutSection' })

const props = defineProps<PreferenceSectionProps>()

const emit = defineEmits<{
  /** 仅包含本次改动的界面布局字段 */
  update: [patch: Partial<App.AppSettings>]
}>()

/** 尺寸和圆角分段按钮的选中、未选两态 */
const SEGMENT_CLASS: Readonly<Record<'selected' | 'idle', string>> = Object.freeze({
  selected: 'pointer-events-none bg-background font-medium text-foreground',
  idle: 'text-muted-foreground hover:text-foreground',
})

const { t } = useI18n()

/** 系统设置可隐藏或锁定界面布局字段，个人中心沿用默认权限 */
const { visible, editable, readonly } = usePreferenceFieldGate(props)

/** 字体候选与读取状态仅用于当前选择器 */
const localFonts = useLocalFonts(() => props.settings.fontFamily)

/** 字重方案沿用其他偏好项的分段选择控件 */
const fontWeightModes = computed(() => FONT_WEIGHT_MODES.map(mode => ({
  value: mode.value,
  label: t(mode.labelKey),
})))

/**
 * 选择已有或手动输入的本机字体，字段锁定时不提交
 * @param value 选择器返回的字体名称
 */
function handleFontSelect(value: unknown) {
  if (editable('fontFamily') && isFontFamily(value))
    emit('update', { fontFamily: value })
}

/** 界面尺寸选项，包含控件高度与字号 */
const appSizes = computed(() =>
  APP_SIZES.map(s => ({
    value: s.value,
    px: s.px,
    controlPx: s.controlPx,
    label: t(s.labelKey),
  })),
)

/** 当前选中的尺寸档，未命中时回退到 md */
const currentSize = computed(() =>
  appSizes.value.find(s => s.value === props.settings.appSize) ?? {
    value: 'md',
    px: 14,
    controlPx: 28,
    label: t('size.md'),
  },
)

/** 圆角档位选项 */
const radiusOptions = computed(() =>
  RADIUS_OPTIONS.map(r => ({
    value: r.value,
    label: t(r.labelKey),
  })),
)
</script>

<template>
  <!-- 界面布局：与外观设置相同的设置行，左侧标题和说明，右侧控件；窄屏时控件换到下一行 -->
  <section class="col">
    <!-- 界面尺寸：左侧说明当前控件高度和字号，右侧五档选择 -->
    <PreferenceFieldRow
      v-if="visible('appSize')"
      :label="t('preferences.appSize')"
      :description="t('preferences.appSizePreview', { control: currentSize.controlPx, font: currentSize.px })"
      :readonly="readonly('appSize')"
    >
      <div class="w-full min-w-0 rounded-md bg-muted p-1">
        <div class="grid grid-cols-5 gap-1">
          <PlainButton
            v-for="size in appSizes"
            :key="size.value"
            :disabled="!editable('appSize')"
            :aria-pressed="props.settings.appSize === size.value"
            class="col min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1 py-tight text-center transition-colors disabled:pointer-events-none disabled:opacity-50"
            :class="props.settings.appSize === size.value ? SEGMENT_CLASS.selected : SEGMENT_CLASS.idle"
            :title="t('preferences.appSizePreview', { control: size.controlPx, font: size.px })"
            @click="emit('update', { appSize: size.value })"
          >
            <span class="text-xs leading-none">{{ size.label }}</span>
            <span class="text-caption-muted">
              {{ size.controlPx }}px
            </span>
          </PlainButton>
        </div>
      </div>
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('fontFamily')"
      :label="t('preferences.fontFamily')"
      :description="t('preferences.fontFamilyDesc')"
      :readonly="readonly('fontFamily')"
    >
      <div class="grid w-full min-w-0 grid-cols-12 items-center gap-tight">
        <div class="min-w-0" :class="localFonts.canReadLocalFonts && editable('fontFamily') ? 'col-span-7' : 'col-span-12'">
          <OptionSelect
            :model-value="props.settings.fontFamily"
            :options="localFonts.options.value"
            :disabled="!editable('fontFamily')"
            :aria-label="t('preferences.fontFamily')"
            :search-placeholder="t('preferences.fontSearch')"
            search-mode="remote"
            @search="localFonts.keyword.value = $event"
            @update:model-value="handleFontSelect"
          />
        </div>
        <LoadingButton
          v-if="localFonts.canReadLocalFonts && editable('fontFamily')"
          size="sm"
          variant="outline"
          class="col-span-5 h-auto min-h-control min-w-0 whitespace-normal"
          :loading="localFonts.loading.value"
          @click="localFonts.readLocalFonts"
        >
          {{ t('preferences.readLocalFonts') }}
        </LoadingButton>
      </div>
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('fontWeightMode')"
      :label="t('preferences.fontWeightMode')"
      :description="t('preferences.fontWeightModeDesc')"
      :readonly="readonly('fontWeightMode')"
    >
      <div class="grid w-full grid-cols-12">
        <SegmentedButtonGroup
          fill
          class="col-span-12 @3xl:col-span-6 @3xl:col-start-7"
          :options="fontWeightModes"
          :model-value="props.settings.fontWeightMode"
          :disabled="!editable('fontWeightMode')"
          @update:model-value="value => emit('update', { fontWeightMode: value })"
        />
      </div>
    </PreferenceFieldRow>

    <!-- 圆角选项在控件列内等分排列 -->
    <PreferenceFieldRow
      v-if="visible('radius')"
      :label="t('preferences.radius')"
      :description="t('preferences.radiusDesc')"
      :readonly="readonly('radius')"
    >
      <div class="w-full min-w-0 rounded-md bg-muted p-1">
        <div class="grid grid-cols-6 gap-1">
          <PlainButton
            v-for="opt in radiusOptions"
            :key="opt.value"
            :disabled="!editable('radius')"
            :aria-pressed="props.settings.radius === opt.value"
            class="col min-w-0 cursor-pointer items-center justify-center gap-1 rounded-md px-1 py-tight text-center transition-colors disabled:pointer-events-none disabled:opacity-50"
            :class="props.settings.radius === opt.value ? SEGMENT_CLASS.selected : SEGMENT_CLASS.idle"
            @click="emit('update', { radius: opt.value })"
          >
            <div
              class="h-4 w-5 rounded-(--preview-radius) border-[1.5px] border-current/40"
              :style="{ '--preview-radius': `${opt.value}rem` }"
              aria-hidden="true"
            />
            <span class="text-xs leading-none">{{ opt.label }}</span>
          </PlainButton>
        </div>
      </div>
    </PreferenceFieldRow>
  </section>
</template>
