<script setup lang="ts">
import type { Component } from 'vue'
import type { PreferenceSectionProps } from '../../composables/usePreferenceFieldGate'
import { Monitor, MoonStar, SunMedium } from '@lucide/vue'
import { useIsDark } from '@panova/framework/composables/useTheme'
import { LOCALE_OPTIONS } from '@panova/framework/locales'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePreferenceFieldGate } from '../../composables/usePreferenceFieldGate'
import ColorSchemePicker from '../ColorSchemePicker.vue'
import PreferenceFieldRow from '../PreferenceFieldRow.vue'

// 共用外观控件；灰度与色弱开关位于完整配色选择器之前，个人中心与系统设置共用，修改通过 update 事件交给调用方
defineOptions({ name: 'AppearanceSection' })

const props = defineProps<PreferenceSectionProps>()

const emit = defineEmits<{
  /** 仅包含本次修改的外观设置字段 */
  update: [patch: Partial<App.AppSettings>]
}>()

const { t } = useI18n()

/** 字段可见性、可编辑性和标题遵循当前身份的设置权限 */
const { visible, editable, readonly } = usePreferenceFieldGate(props)

/** 主题模式选项（浅色 / 深色 / 跟随系统） */
const themeModes = computed<{ value: App.ThemeMode, label: string, icon: Component }[]>(() => [
  {
    value: 'light',
    label: t('theme.light'),
    icon: SunMedium,
  },
  {
    value: 'dark',
    label: t('theme.dark'),
    icon: MoonStar,
  },
  {
    value: 'system',
    label: t('theme.system'),
    icon: Monitor,
  },
])

/** 为主题模式选择组关联稳定的表单标识 */
const fieldId = useId()

/** 将“跟随系统”解析为当前实际明暗状态，供色块预览 */
const isDark = useIsDark(() => props.settings.themeMode)

/** 语言选项：语言名按当前界面语言翻译，供分段选择组展示 */
const localeOptions = computed(() =>
  LOCALE_OPTIONS.map(option => ({
    value: option.value,
    label: t(option.labelKey),
  })),
)
</script>

<template>
  <!-- 外观设置：与个人中心其他分区使用相同的设置行布局，每行都带一句说明，和系统设置的字段行一致 -->
  <section class="col">
    <!-- 主题模式：胶囊选择组 -->
    <PreferenceFieldRow
      v-if="visible('themeMode')"
      :label="t('preferences.themeMode')"
      :description="t('preferences.themeModeDesc')"
      :readonly="readonly('themeMode')"
    >
      <div class="grid w-full grid-cols-12">
        <SegmentedButtonGroup
          fill
          class="col-span-12 @7xl:col-span-9 @7xl:col-start-4"
          :options="themeModes"
          :model-value="props.settings.themeMode"
          :disabled="!editable('themeMode')"
          @update:model-value="mode => emit('update', { themeMode: mode })"
        />
      </div>
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('locale')"
      :label="t('preferences.interfaceLanguage')"
      :description="t('preferences.interfaceLanguageDesc')"
      :readonly="readonly('locale')"
    >
      <div class="grid w-full grid-cols-12">
        <SegmentedButtonGroup
          fill
          class="col-span-12 @3xl:col-span-8 @3xl:col-start-5"
          :options="localeOptions"
          :model-value="props.settings.locale"
          :disabled="!editable('locale')"
          @update:model-value="locale => emit('update', { locale })"
        />
      </div>
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('grayscale')"
      :label="t('preferences.grayscale')"
      :description="t('preferences.grayscaleDesc')"
      :readonly="readonly('grayscale')"
      :label-for="`${fieldId}-grayscale`"
      :description-id="`${fieldId}-grayscale-desc`"
    >
      <Switch
        :id="`${fieldId}-grayscale`"
        :model-value="props.settings.grayscale"
        :disabled="!editable('grayscale')"
        :aria-describedby="`${fieldId}-grayscale-desc`"
        @update:model-value="value => emit('update', { grayscale: value })"
      />
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('colorWeak')"
      :label="t('preferences.colorWeak')"
      :description="t(props.settings.colorWeak && props.settings.grayscale ? 'preferences.colorWeakGrayscaleDesc' : 'preferences.colorWeakDesc')"
      :readonly="readonly('colorWeak')"
      :label-for="`${fieldId}-color-weak`"
      :description-id="`${fieldId}-color-weak-desc`"
    >
      <Switch
        :id="`${fieldId}-color-weak`"
        :model-value="props.settings.colorWeak"
        :disabled="!editable('colorWeak')"
        :aria-describedby="`${fieldId}-color-weak-desc`"
        @update:model-value="value => emit('update', { colorWeak: value })"
      />
    </PreferenceFieldRow>

    <PreferenceFieldRow
      v-if="visible('colorScheme')"
      :label="t('preferences.colorScheme')"
      :description="t('preferences.colorSchemeDesc')"
      :readonly="readonly('colorScheme')"
      :label-for="`${fieldId}-scheme`"
    >
      <ColorSchemePicker
        :id="`${fieldId}-scheme`"
        :model-value="props.settings.colorScheme"
        :dark="isDark"
        :color-weak="props.settings.colorWeak"
        :disabled="!editable('colorScheme')"
        @update:model-value="value => emit('update', { colorScheme: value })"
      />
    </PreferenceFieldRow>
  </section>
</template>
