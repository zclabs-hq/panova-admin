import type { MultiTabEntry } from '@panova/framework/stores/multi-tab'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { MULTI_TAB_SHORTCUT_LIMIT } from '@panova/framework/constants/multi-tab'
import { useAppStore } from '@panova/framework/stores/app'
import { useMenuStore } from '@panova/framework/stores/menu'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { findMenuTrail } from '../utils/menu-path'

/** 固定标签自成一组，排在最前且不显示组名 */
const PINNED_GROUP_KEY = 'pinned'

/** 不在菜单树里的页面归到同一组 */
const OTHER_GROUP_KEY = 'other'

/** 标签栏按一级菜单划出的一组标签 */
export interface TabGroup {
  /** 固定组和其他组用固定标识，其余用一级菜单的 key */
  key: string
  /** 组名；固定组为空，不显示组名也不能收起 */
  label: string
  /** 组内标签，保持标签栏原有的先后顺序 */
  tabs: MultiTabEntry[]
}

/**
 * 多标签栏的分组、收起、快捷序号和拖拽分段；都从标签状态和菜单树推导，不写回标签状态
 *
 * @returns 渲染用的分组、露出的标签、快捷序号，以及分组收起和拖拽分段的判断
 */
export function useMultiTabGroups() {
  const { t } = useI18n()

  /** 组名取菜单标题的当前语言文案 */
  const { displayLabel } = useMenuLabel()

  /** 是否分组由用户偏好决定 */
  const appStore = useAppStore()

  /** 分组按一级菜单划分，菜单树随身份切换 */
  const menuStore = useMenuStore()

  const tabStore = useMultiTabStore()

  /** 是否按一级菜单分组显示 */
  const grouped = computed(() => appStore.settings.multiTabGrouped)

  /** 已收起的组；只在本次打开期间保留，刷新后全部展开 */
  const collapsedGroupKeys = ref(new Set<string>())

  /**
   * 渲染时按菜单树算出每个标签所属的一级菜单，不写进标签状态，菜单变化后分组跟着变
   * 组的顺序按组内第一个标签在标签栏里出现的先后
   */
  const tabGroups = computed<TabGroup[]>(() => {
    const groups = new Map<string, TabGroup>()

    for (const tab of tabStore.tabs) {
      const topMenu = tab.pinned
        ? undefined
        : findMenuTrail(menuStore.menuTree, tab.path)[0]

      const key = tab.pinned
        ? PINNED_GROUP_KEY
        : topMenu?.key ?? OTHER_GROUP_KEY

      const group = groups.get(key)

      if (group) {
        group.tabs.push(tab)
        continue
      }
      groups.set(key, {
        key,
        label: tab.pinned
          ? ''
          : topMenu
            ? displayLabel(topMenu.label)
            : t('multiTab.otherGroup'),
        tabs: [tab],
      })
    }
    return [
      ...groups.values(),
    ]
  })

  /**
   * 判断分组当前是否收起；没有组名的固定组始终展开
   *
   * @param group 标签栏里的一组
   */
  function isGroupCollapsed(group: TabGroup): boolean {
    return Boolean(group.label) && collapsedGroupKeys.value.has(group.key)
  }

  /**
   * 取分组当前露出的标签；收起时只留当前页，用户仍能看到自己在哪个页面
   *
   * @param group 标签栏里的一组
   */
  function shownTabsOf(group: TabGroup): MultiTabEntry[] {
    return isGroupCollapsed(group)
      ? group.tabs.filter(tab => tab.path === tabStore.displayActiveTabPath)
      : group.tabs
  }

  /**
   * 点组名收起或展开该组
   *
   * @param key 分组标识
   */
  function toggleGroup(key: string) {
    // 复制一份再改，让依赖分组状态的计算重新执行
    const next = new Set(collapsedGroupKeys.value)

    if (!next.delete(key))
      next.add(key)
    collapsedGroupKeys.value = next
  }

  /** 标签栏实际渲染的分组；不分组时整条标签栏当作一个没有组名的组，两种情况共用同一套模板 */
  const renderedGroups = computed<TabGroup[]>(() => grouped.value
    ? tabGroups.value
    : [
        { key: 'all', label: '', tabs: tabStore.tabs },
      ])

  /** 标签栏上实际露出的标签，按显示顺序；收起的组只算露出的当前页 */
  const shownTabs = computed(() => renderedGroups.value.flatMap(shownTabsOf))

  /** 标签路径到快捷序号的对照，只编前 9 个露出的标签 */
  const tabNumbers = computed(() => new Map(
    shownTabs.value
      .slice(0, MULTI_TAB_SHORTCUT_LIMIT)
      .map((tab, index) => [tab.path, index + 1]),
  ))

  /** 标签路径到分组标识的对照，下拉列表里拖拽时用来限制在组内 */
  const tabGroupKeys = computed(() => new Map(
    tabGroups.value.flatMap(group => group.tabs.map(tab => [tab.path, group.key])),
  ))

  /** 下拉列表的标签顺序，分组时和标签栏一致按组排列 */
  const listedTabs = computed(() => renderedGroups.value.flatMap(group => group.tabs))

  /**
   * 取标签允许拖动的范围：分组时限制在组内，不分组时固定标签和普通标签各成一段
   *
   * @param tab 标签记录
   */
  function dragZoneOf(tab: MultiTabEntry): string {
    if (grouped.value)
      return tabGroupKeys.value.get(tab.path) ?? OTHER_GROUP_KEY
    return tab.pinned ? PINNED_GROUP_KEY : 'normal'
  }

  return {
    grouped,
    collapsedGroupKeys,
    renderedGroups,
    shownTabs,
    tabNumbers,
    listedTabs,
    isGroupCollapsed,
    shownTabsOf,
    toggleGroup,
    dragZoneOf,
  }
}
