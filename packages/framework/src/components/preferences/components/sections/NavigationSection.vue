<script setup lang="ts">
import type { PreferenceSectionProps } from '../../composables/usePreferenceFieldGate'
import { useRootFontSize } from '@panova/framework/composables/useTheme'
import { getNavDarkState, getNavMode, hasSideNav, isHeaderSpanningPage, NAV_MODES, SIDEBAR_WIDTH_RANGE } from '@panova/framework/constants/nav-mode'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Slider } from '@panova/ui/components/ui/slider'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePreferenceFieldGate } from '../../composables/usePreferenceFieldGate'
import PreferenceFieldRow from '../PreferenceFieldRow.vue'

// 导航偏好控件组包含导航模式、顶栏占满宽度、导航样式、侧栏宽度和深色导航，与其他分区一样左侧标题、右侧控件，个人中心与系统设置共用，修改通过 update 事件交给调用方
defineOptions({ name: 'NavigationSection' })

const props = defineProps<PreferenceSectionProps>()

const emit = defineEmits<{
  /** 仅包含本次改动的导航设置字段；深色联动时一次带两个字段 */
  update: [patch: Partial<App.AppSettings>]
}>()

/** 导航模式卡和导航样式卡的外框，选中和未选两态 */
const OPTION_CARD_CLASS: Readonly<Record<'selected' | 'idle', string>> = Object.freeze({
  selected: 'border-primary bg-selection text-selection-foreground ring-2 ring-primary/30',
  idle: 'border-border bg-background/60 hover:border-border hover:bg-accent hover:text-accent-foreground',
})

/** 选择卡内缩略图的底框，选中和未选两态 */
const OPTION_CARD_FRAME_CLASS: Readonly<Record<'selected' | 'idle', string>> = Object.freeze({
  selected: 'bg-background/80 ring-1 ring-border/60',
  idle: 'bg-muted/50',
})

const { t } = useI18n()

/** 系统设置可隐藏或锁定导航字段，个人中心沿用默认权限 */
const { visible, editable, readonly } = usePreferenceFieldGate(props)

/** 当前选中模式的元数据，未知取值按侧边单栏显示 */
const currentNavMode = computed(() => getNavMode(props.settings.navMode))

/**
 * 导航模式选择卡：文案加缩略图的区域标记
 * 侧边单栏开了占满宽度时，缩略图同样画出横跨整页的顶栏
 */
const navModes = computed(() =>
  NAV_MODES.map((mode) => {
    const topShown = isHeaderSpanningPage({ navMode: mode.value, headerFullWidth: props.settings.headerFullWidth })

    return {
      value: mode.value,
      label: t(mode.labelKey),
      topShown,
      hasRail: mode.hasRail,
      hasSidebar: mode.hasSidebar,
      hasHeaderMenu: mode.hasHeaderMenu,
    }
  }),
)

/** 导航样式选项（经典 / 嵌入式 / 浮动式） */
const layoutModes = computed<{ value: App.LayoutMode, label: string }[]>(() => [
  {
    value: 'sidebar',
    label: t('layoutMode.sidebar'),
  },
  {
    value: 'inset',
    label: t('layoutMode.inset'),
  },
  {
    value: 'floating',
    label: t('layoutMode.floating'),
  },
])

/** 1rem 对应的像素，侧栏宽度按当前界面尺寸换算成像素显示 */
const rootFontSize = useRootFontSize()

/** 侧栏宽度的说明：当前模式有树形侧栏或第二栏才能调宽度，图标栏宽度固定，没有可调宽度的侧栏时换成原因 */
const sidebarWidthHint = computed(() =>
  t(currentNavMode.value.hasSidebar ? 'preferences.sidebarWidthDesc' : 'preferences.sidebarWidthUnavailable'),
)

/** 滑块旁显示的像素宽度 */
const sidebarWidthPx = computed(() => Math.round(props.settings.sidebarWidth * rootFontSize.value))

/**
 * 滑块拖动时写回侧栏宽度
 *
 * @param value 滑块的取值数组，单滑块只有一项
 */
function updateSidebarWidth(value: number[] | undefined) {
  const width = value?.[0]

  if (width !== undefined)
    emit('update', { sidebarWidth: width })
}

/** 两个深色开关显示的生效值，以及当前是否联动 */
const navDark = computed(() => getNavDarkState(props.settings))

/** 当前模式有没有侧边导航，顶部下拉没有，深色侧栏开关随之禁用 */
const sideNavAvailable = computed(() => hasSideNav(currentNavMode.value))

/** 联动时要一起写两个字段，任一字段对当前身份不可见或不可改，两个开关都不能动 */
const linkedWritable = computed(() =>
  ['sidebarDark', 'headerDark'].every(key => visible(key) && editable(key)),
)

/** 深色侧栏开关是否禁用 */
const sidebarDarkDisabled = computed(() =>
  !sideNavAvailable.value || !editable('sidebarDark') || (navDark.value.linked && !linkedWritable.value),
)

/** 深色顶栏开关是否禁用 */
const headerDarkDisabled = computed(() =>
  !editable('headerDark') || (navDark.value.linked && !linkedWritable.value),
)

/** 联动时两个开关共用的说明，可写和只读各一句 */
const linkedHint = computed(() =>
  t(linkedWritable.value ? 'preferences.navDarkLinked' : 'preferences.navDarkLinkedReadonly'),
)

/** 深色侧栏的说明：没有侧栏、联动、默认三种情况 */
const sidebarDarkHint = computed(() => {
  if (!sideNavAvailable.value)
    return t('preferences.sidebarDarkUnavailable')
  return navDark.value.linked
    ? linkedHint.value
    : t('preferences.sidebarDarkDesc')
})

/** 深色顶栏的说明：联动、默认两种情况 */
const headerDarkHint = computed(() =>
  navDark.value.linked
    ? linkedHint.value
    : t('preferences.headerDarkDesc'),
)

/**
 * 切换深色侧栏或深色顶栏
 * 联动时两个字段必须一致，否则生效值仍受另一字段影响，因此同时更新两个字段
 *
 * @param field 用户操作的开关对应的字段
 * @param value 开关的新值
 */
function updateNavDark(field: 'sidebarDark' | 'headerDark', value: boolean) {
  if (navDark.value.linked) {
    emit('update', { sidebarDark: value, headerDark: value })
    return
  }
  emit('update', field === 'sidebarDark'
    ? { sidebarDark: value }
    : { headerDark: value })
}
</script>

<template>
  <!-- 导航设置：与外观设置相同的设置行，左侧标题和说明，右侧控件；窄屏时控件换到下一行 -->
  <section class="col">
    <!-- 导航模式：右侧六张带骨架缩略图的选择卡，三列两行；左侧说明跟随选中模式 -->
    <PreferenceFieldRow
      v-if="visible('navMode')"
      :data-tour="TOUR_ANCHOR.NAVIGATION_MODE"
      :label="t('preferences.navMode')"
      :description="t(currentNavMode.descKey)"
      :readonly="readonly('navMode')"
    >
      <div class="grid w-full min-w-0 grid-cols-3 gap-tight">
        <PlainButton
          v-for="mode in navModes"
          :key="mode.value"
          :disabled="!editable('navMode')"
          :aria-pressed="props.settings.navMode === mode.value"
          class="relative col min-w-0 cursor-pointer items-center gap-1 rounded-md border p-1 transition-all disabled:pointer-events-none disabled:opacity-50"
          :class="props.settings.navMode === mode.value ? OPTION_CARD_CLASS.selected : OPTION_CARD_CLASS.idle"
          @click="emit('update', { navMode: mode.value })"
        >
          <div
            class="w-full rounded-sm p-0.5 transition-colors"
            :class="props.settings.navMode === mode.value ? OPTION_CARD_FRAME_CLASS.selected : OPTION_CARD_FRAME_CLASS.idle"
          >
            <!-- 缩略图：顶栏、图标栏、侧栏按模式出现；菜单所在的横条用主色标出 -->
            <div class="col aspect-4/3 overflow-hidden rounded-xs bg-background">
              <div
                v-if="mode.topShown"
                class="h-1.5 shrink-0"
                :class="mode.hasHeaderMenu ? 'bg-primary/22' : 'bg-muted'"
              />
              <div class="flex min-h-0 flex-1">
                <div v-if="mode.hasRail" class="w-[10%] shrink-0 bg-primary/30" />
                <div v-if="mode.hasSidebar" class="w-[24%] shrink-0 bg-primary/14" />
                <div class="col min-w-0 flex-1 gap-0.5 p-0.5">
                  <div
                    v-if="!mode.topShown"
                    class="h-1 shrink-0 rounded-full"
                    :class="mode.hasHeaderMenu ? 'bg-primary/22' : 'bg-muted'"
                  />
                  <div class="flex-1 rounded-xs bg-muted/80" />
                </div>
              </div>
            </div>
          </div>
          <span class="text-xs font-medium">{{ mode.label }}</span>
        </PlainButton>
      </div>
    </PreferenceFieldRow>

    <!-- 顶栏占满宽度：只在侧边单栏下有意义，作为导航模式的子行 -->
    <PreferenceFieldRow
      v-if="visible('headerFullWidth') && props.settings.navMode === 'side-single'"
      child
      :label="t('preferences.headerFullWidth')"
      :description="t('preferences.headerFullWidthDesc')"
      :readonly="readonly('headerFullWidth')"
    >
      <Switch
        :model-value="props.settings.headerFullWidth"
        :disabled="!editable('headerFullWidth')"
        @update:model-value="value => emit('update', { headerFullWidth: value })"
      />
    </PreferenceFieldRow>

    <!-- 导航样式：右侧三张带骨架缩略预览的选择卡 -->
    <PreferenceFieldRow
      v-if="visible('layout')"
      :data-tour="TOUR_ANCHOR.NAVIGATION_STYLE"
      :label="t('preferences.layoutMode')"
      :description="layoutModes.find((l) => l.value === props.settings.layout)?.label"
      :readonly="readonly('layout')"
    >
      <div class="grid w-full min-w-0 grid-cols-3 gap-tight">
        <PlainButton
          v-for="layout in layoutModes"
          :key="layout.value"
          :disabled="!editable('layout')"
          :aria-pressed="props.settings.layout === layout.value"
          class="relative col min-w-0 cursor-pointer items-center gap-1 rounded-md border p-1 transition-all disabled:pointer-events-none disabled:opacity-50"
          :class="props.settings.layout === layout.value ? OPTION_CARD_CLASS.selected : OPTION_CARD_CLASS.idle"
          @click="emit('update', { layout: layout.value })"
        >
          <div
            class="w-full rounded-sm p-0.5 transition-colors"
            :class="props.settings.layout === layout.value ? OPTION_CARD_FRAME_CLASS.selected : OPTION_CARD_FRAME_CLASS.idle"
          >
            <div
              v-if="layout.value === 'sidebar'"
              class="flex aspect-4/3 overflow-hidden rounded-xs bg-background"
            >
              <div class="w-[36%] bg-primary/14" />
              <div class="col flex-1 gap-0.5 p-0.5">
                <div class="h-1 rounded-full bg-muted" />
                <div class="flex-1 rounded-xs bg-muted/80" />
              </div>
            </div>
            <div
              v-else-if="layout.value === 'inset'"
              class="flex aspect-4/3 overflow-hidden rounded-xs bg-background p-0.5"
            >
              <div class="w-[34%] rounded-xs bg-primary/14" />
              <div class="col flex-1 gap-0.5 pl-0.5">
                <div class="h-1 rounded-full bg-muted" />
                <div class="flex-1 rounded-xs bg-muted/80" />
              </div>
            </div>
            <div v-else class="flex aspect-4/3 overflow-hidden rounded-xs bg-background p-0.5">
              <div class="w-[32%] rounded-sm bg-primary/14" />
              <div class="col flex-1 gap-0.5 pl-0.5">
                <div class="h-1 rounded-full bg-muted" />
                <div class="flex-1 rounded-sm bg-muted/80" />
              </div>
            </div>
          </div>
          <span class="text-xs font-medium">{{ layout.label }}</span>
        </PlainButton>
      </div>
    </PreferenceFieldRow>

    <div :data-tour="TOUR_ANCHOR.NAVIGATION_DETAILS" class="col">
      <!-- 侧栏宽度：右侧滑块和导航样式选择卡同宽，旁边显示按当前界面尺寸换算的像素；没有可调宽度的侧栏时禁用，说明换成原因 -->
      <PreferenceFieldRow
        v-if="visible('sidebarWidth')"
        :label="t('preferences.sidebarWidth')"
        :description="sidebarWidthHint"
        :readonly="readonly('sidebarWidth')"
      >
        <div class="grid w-full min-w-0 grid-cols-12 items-center gap-tight">
          <Slider
            :model-value="[props.settings.sidebarWidth]"
            :min="SIDEBAR_WIDTH_RANGE.min"
            :max="SIDEBAR_WIDTH_RANGE.max"
            :step="SIDEBAR_WIDTH_RANGE.step"
            :disabled="!currentNavMode.hasSidebar || !editable('sidebarWidth')"
            class="col-span-9 min-w-0"
            @update:model-value="updateSidebarWidth"
          />
          <span class="col-span-3 text-right text-caption-muted">{{ sidebarWidthPx }}px</span>
        </div>
      </PreferenceFieldRow>

      <!-- 深色侧栏：开关显示生效值；没有侧栏或联动只读时禁用，说明换成原因 -->
      <PreferenceFieldRow
        v-if="visible('sidebarDark')"
        :label="t('preferences.sidebarDark')"
        :description="sidebarDarkHint"
        :readonly="readonly('sidebarDark')"
      >
        <Switch
          :model-value="navDark.sidebar"
          :disabled="sidebarDarkDisabled"
          @update:model-value="val => updateNavDark('sidebarDark', val)"
        />
      </PreferenceFieldRow>

      <!-- 深色顶栏：开关显示生效值；联动只读时禁用 -->
      <PreferenceFieldRow
        v-if="visible('headerDark')"
        :label="t('preferences.headerDark')"
        :description="headerDarkHint"
        :readonly="readonly('headerDark')"
      >
        <Switch
          :model-value="navDark.header"
          :disabled="headerDarkDisabled"
          @update:model-value="val => updateNavDark('headerDark', val)"
        />
      </PreferenceFieldRow>
    </div>
  </section>
</template>
