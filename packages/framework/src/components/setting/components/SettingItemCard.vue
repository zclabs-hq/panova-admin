<script setup lang="ts">
import type { SettingOverrideState } from '../shared'
import { RotateCcw, ShieldExclamationPoint } from '@lucide/vue'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SETTING_OVERRIDE_STATE } from '../shared'

// 设置组内容卡片：顶部为设置组标题（h2，比面板内各分节的 h3 大一档）、取值来源标签和恢复继承按钮，外层包裹各面板的字段区
defineOptions({ name: 'SettingItemCard' })

const props = withDefaults(defineProps<Props>(), { sensitive: false })

const emit = defineEmits<{
  /** 用户请求清除当前租户的设置覆盖 */
  revert: []
}>()

/** 设置组内容卡片参数 */
interface Props {
  /** 设置组名称 */
  title: string
  /** 设置组稳定编码 */
  settingKey: string
  /** 设置组用途说明 */
  description: string
  /** 当前设置组的取值来源；为 `overridden` 时展示「恢复继承」按钮 */
  overrideState: SettingOverrideState
  /** 保存进行中临时禁用「恢复继承」 */
  revertDisabled?: boolean
  /** 是否展示敏感设置提示 */
  sensitive?: boolean
}

const { t } = useI18n()

/** 取值来源标签：全局默认 / 已覆盖 / 继承平台 */
const sourceLabel = computed(() => {
  if (props.overrideState === SETTING_OVERRIDE_STATE.GLOBAL) {
    return t('page.system.setting.center.sourceGlobal')
  }
  return props.overrideState === SETTING_OVERRIDE_STATE.OVERRIDDEN
    ? t('page.system.setting.center.sourceOverridden')
    : t('page.system.setting.center.sourceInherited')
})
</script>

<template>
  <!-- 窄屏内容是一行行设置项，自带上下留白，卡片内边距降一档，把宽度留给输入框 -->
  <section class="col gap-base p-base lg:p-loose">
    <div class="flex items-start justify-between gap-base">
      <div class="col min-w-0 gap-0.5">
        <h2 class="truncate text-title">
          {{ props.title }}
        </h2>
        <p class="truncate font-mono text-caption-muted">
          {{ props.settingKey }}
        </p>
      </div>
      <div class="row shrink-0 gap-tight">
        <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
          {{ sourceLabel }}
        </span>
        <Button
          v-if="props.overrideState === SETTING_OVERRIDE_STATE.OVERRIDDEN"
          variant="ghost"
          size="sm"
          class="gap-tight"
          :disabled="props.revertDisabled"
          @click="emit('revert')"
        >
          <RotateCcw class="size-3.5" aria-hidden="true" />
          {{ t('page.system.setting.center.revert') }}
        </Button>
      </div>
    </div>

    <p v-if="props.description" class="text-caption-muted leading-relaxed">
      {{ props.description }}
    </p>

    <NoticeBar
      v-if="props.sensitive"
      tone="warning"
      size="sm"
      class="flex items-start gap-tight"
    >
      <ShieldExclamationPoint class="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ t('page.system.setting.sensitiveHint') }}</span>
    </NoticeBar>

    <slot />
  </section>
</template>
