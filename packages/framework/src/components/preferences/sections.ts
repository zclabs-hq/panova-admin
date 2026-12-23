import type { Component } from 'vue'
import AppearanceSection from './components/sections/AppearanceSection.vue'
import LayoutSection from './components/sections/LayoutSection.vue'
import NavigationSection from './components/sections/NavigationSection.vue'
import TimeZoneSection from './components/sections/TimeZoneSection.vue'
import TopbarSection from './components/sections/TopbarSection.vue'

/** 偏好设置的一个分区：标题、控件组件，以及它负责的偏好字段 */
export interface PreferenceSection {
  /** 分区标题多语言键 */
  titleKey: string
  /** 该分区复用的偏好控件组件 */
  component: Component
  /** 分区包含的偏好字段名；字段成员的唯一来源，新增字段只在此维护 */
  fields: (keyof App.AppSettings)[]
}

/** 个人中心与系统设置共用的偏好分区、控件和字段清单 */
export const PREFERENCE_SECTIONS: PreferenceSection[] = [
  {
    titleKey: 'preferences.section.timeZone',
    component: TimeZoneSection,
    fields: ['timeZone'],
  },
  {
    titleKey: 'preferences.section.appearance',
    component: AppearanceSection,
    fields: [
      'themeMode',
      'locale',
      'grayscale',
      'colorWeak',
      'colorScheme',
    ],
  },
  {
    titleKey: 'preferences.section.navigation',
    component: NavigationSection,
    fields: [
      'navMode',
      'headerFullWidth',
      'layout',
      'sidebarWidth',
      'sidebarDark',
      'headerDark',
    ],
  },
  {
    titleKey: 'preferences.section.layout',
    component: LayoutSection,
    fields: [
      'appSize',
      'fontFamily',
      'fontWeightMode',
      'radius',
    ],
  },
  {
    titleKey: 'preferences.section.topbar',
    component: TopbarSection,
    fields: [
      'searchVisible',
      'multiTabVisible',
      'multiTabDraggable',
      'multiTabMiddleClose',
      'multiTabMode',
      'multiTabGrouped',
      'multiTabNumbered',
    ],
  },
]
