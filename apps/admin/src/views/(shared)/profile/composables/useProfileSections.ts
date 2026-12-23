import type { Ref } from 'vue'
import type { ProfileBlockKey, ProfileSectionEntry, ProfileSectionKey } from '../shared'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { onBeforeUnmount, onScopeDispose, ref, watch } from 'vue'
import { getProfileBlocks, parseProfileSection } from '../shared'

/** 分节顶部越过滚动容器顶部这么远以内时，视为当前分节；取值小于最矮一节（时区）的高度，卡片在顶部时高亮第一节 */
const ACTIVE_LINE_OFFSET = 48

/** 平滑滚动的锁定时间；浏览器没有 scrollend 时，到时恢复滚动监听 */
const SMOOTH_SCROLL_LOCK_MS = 700

/**
 * 个人中心当前页面与页内卡片：左侧一级切换右侧页面，当前页面写入路由 state 供刷新和返回时还原；
 * 页内滚动时同步高亮二级项，点击二级项平滑滚动到对应卡片
 *
 * @param scrollRegion 页面的滚动容器
 * @param visibleSections 当前可用分区列表
 * @returns 当前页面、当前卡片、卡片元素登记和切换方法
 */
export function useProfileSections(
  scrollRegion: Readonly<Ref<Nullable<HTMLElement>>>,
  visibleSections: Readonly<Ref<readonly ProfileSectionEntry[]>>,
) {
  const { route, router, replaceTo } = useNavigation()

  /** 仅在本页同步，避免缓存页串扰 */
  const pagePath = route.path

  /**
   * 校验当前导航分区是否仍在可见集合内
   *
   * @param section 待校验的分区标识
   * @returns 可见时返回 true
   */
  function isSectionVisible(section: Nullable<ProfileSectionKey>): section is ProfileSectionKey {
    return section !== null && visibleSections.value.some(item => item.key === section)
  }

  const initialCandidate = parseProfileSection(router.options.history.state.profileSection)

  /** 导航当前选中的页面，刷新后从浏览历史还原 */
  const activeSection = ref<ProfileSectionKey>(
    isSectionVisible(initialCandidate)
      ? initialCandidate
      : (visibleSections.value[0]?.key ?? 'profile'),
  )

  /** 当前页面里高亮的卡片；页面没有二级项时为 null */
  const activeBlock = ref<Nullable<ProfileBlockKey>>(getProfileBlocks(activeSection.value)[0]?.key ?? null)

  /** 卡片标识到右侧实际元素的索引 */
  const blockEls = new Map<ProfileBlockKey, HTMLElement>()

  // 平滑滚动期间暂停滚动监听，避免途经的卡片抢走高亮
  let scrollLocked = false
  let unlockTimer: Nullable<ReturnType<typeof setTimeout>> = null
  let pendingFrame: Nullable<number> = null

  // 跨页面选卡片时，新页面要等切换动画结束才挂载，记下目标卡片，登记到元素后再滚动
  let pendingBlock: Nullable<ProfileBlockKey> = null

  /**
   * 登记卡片根元素，供滚动计算与定位使用；卸载时传 null 注销
   *
   * @param key 卡片标识
   * @param el 卡片根元素（模板 ref 回调的原始值）
   */
  function setBlockEl(key: ProfileBlockKey, el: unknown) {
    if (!(el instanceof HTMLElement)) {
      blockEls.delete(key)
      return
    }
    blockEls.set(key, el)
    if (pendingBlock === key) {
      pendingBlock = null
      requestAnimationFrame(() => selectBlock(key))
    }
  }

  /** 按页内顺序找最后一个越过基准线的卡片；滚到底部时高亮最后一张 */
  function syncActiveByScroll() {
    const container = scrollRegion.value

    const blocks = getProfileBlocks(activeSection.value)

    if (!container || blocks.length === 0)
      return

    // 已滚到底部，最后几张卡片可能永远越不过基准线
    const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 4

    const containerTop = container.getBoundingClientRect().top

    const passed = blocks.findLast((block) => {
      const el = blockEls.get(block.key)

      return el != null && (atBottom || el.getBoundingClientRect().top - containerTop <= ACTIVE_LINE_OFFSET)
    })

    activeBlock.value = (passed ?? blocks[0]!).key
  }

  /** 滚动回调：合并到帧末计算，避免高频滚动反复读取布局 */
  function handleScroll() {
    if (scrollLocked || pendingFrame !== null)
      return

    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null
      syncActiveByScroll()
    })
  }

  /** 解除平滑滚动锁，恢复滚动监听 */
  function unlockScroll() {
    scrollLocked = false
    if (unlockTimer !== null) {
      clearTimeout(unlockTimer)
      unlockTimer = null
    }
  }

  /**
   * 切换到指定页面，回到页面顶部并高亮第一张卡片
   *
   * @param key 目标页面
   */
  function selectSection(key: ProfileSectionKey) {
    pendingBlock = null
    activeSection.value = key
    activeBlock.value = getProfileBlocks(key)[0]?.key ?? null
    scrollRegion.value?.scrollTo({ top: 0 })
  }

  /**
   * 切换到另一个页面并定位到其中的卡片，窄屏分组下拉可以直接选别的页面的卡片
   *
   * @param section 目标页面
   * @param block 目标页面里的卡片
   */
  function selectSectionBlock(section: ProfileSectionKey, block: ProfileBlockKey) {
    selectSection(section)
    activeBlock.value = block
    pendingBlock = block
  }

  /**
   * 平滑滚动到当前页面里的指定卡片
   *
   * @param key 目标卡片
   */
  function selectBlock(key: ProfileBlockKey) {
    const el = blockEls.get(key)

    const container = scrollRegion.value

    if (!el || !container)
      return

    activeBlock.value = key
    scrollLocked = true
    container.addEventListener('scrollend', unlockScroll, { once: true })
    unlockTimer = setTimeout(unlockScroll, SMOOTH_SCROLL_LOCK_MS)
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // 滚动容器挂载后接管滚动监听
  watch(scrollRegion, (el, previous) => {
    previous?.removeEventListener('scroll', handleScroll)
    el?.addEventListener('scroll', handleScroll, { passive: true })
  })

  // 当前页面写回路由 state；只更新当前路径，避免缓存页污染其他页面
  watch(activeSection, (section) => {
    if (route.path !== pagePath || parseProfileSection(router.options.history.state.profileSection) === section)
      return

    void replaceTo({
      path: route.path,
      state: { profileSection: section },
      force: true,
    })
  })

  // 可见分区变化时（如异步确认工作流未开启）回退到首个可用分区
  watch(visibleSections, (sections) => {
    if (!sections.some(item => item.key === activeSection.value))
      selectSection(sections[0]?.key ?? 'profile')
  })

  // 同一路径带 state 导航时不会重挂组件，按 state 切换页面
  onScopeDispose(router.afterEach((to, _from, failure) => {
    if (failure || to.path !== pagePath)
      return

    const section = parseProfileSection(router.options.history.state.profileSection)

    if (isSectionVisible(section) && section !== activeSection.value)
      selectSection(section)
  }))

  onBeforeUnmount(() => {
    scrollRegion.value?.removeEventListener('scroll', handleScroll)
    if (pendingFrame !== null)
      cancelAnimationFrame(pendingFrame)
    unlockScroll()
  })

  return {
    activeSection,
    activeBlock,
    setBlockEl,
    selectSection,
    selectSectionBlock,
    selectBlock,
  }
}
