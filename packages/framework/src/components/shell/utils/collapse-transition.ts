/**
 * 公共折叠面板展开 / 收起的过渡钩子，用 `v-bind` 挂到 `<Transition>` 上
 * 钩子没有状态，所有折叠面板共用这一份；`<Transition>` 把钩子参数声明为 `Element`，非 `HTMLElement` 没有内联样式，直接跳过
 */
export const COLLAPSE_TRANSITION = Object.freeze({
  onBeforeEnter: (el: Element) => {
    if (!(el instanceof HTMLElement))
      return
    // 展开前先把高度压到 0，作为过渡起点
    el.style.height = '0'
  },
  onEnter: (el: Element) => {
    if (!(el instanceof HTMLElement))
      return
    // 先让浏览器应用起始高度，再播放展开动画
    void el.offsetHeight
    el.style.height = `${el.scrollHeight}px`
  },
  onAfterEnter: (el: Element) => {
    if (!(el instanceof HTMLElement))
      return
    // 过渡结束后清掉内联高度，避免内容变化时高度被锁死
    el.style.height = ''
  },
  onBeforeLeave: (el: Element) => {
    if (!(el instanceof HTMLElement))
      return
    // 收起前锁定当前展开高度，作为收起动画起点
    el.style.height = `${el.scrollHeight}px`
  },
  onLeave: (el: Element) => {
    if (!(el instanceof HTMLElement))
      return
    void el.offsetHeight
    el.style.height = '0'
  },
})
