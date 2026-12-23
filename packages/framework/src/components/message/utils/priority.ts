import { MESSAGE_PRIORITY } from '@panova/framework/enums'
import { TONE_CLASS } from '@panova/ui/lib/tone'

// 消息和公告的标签配色：优先级在我的消息列表、详情和顶部公告横幅里显示一致，来源标签在场景和模板里一致

/** 优先级标签配色，普通优先级不显示 */
export const PRIORITY_TAG_CLASS: Partial<Record<MESSAGE_PRIORITY, string>> = {
  [MESSAGE_PRIORITY.IMPORTANT]: TONE_CLASS.warning,
  [MESSAGE_PRIORITY.URGENT]: TONE_CLASS.destructive,
}

/**
 * 场景和模板的来源标签配色：自定义的高亮，沿用默认的置灰
 *
 * @param customized 是否已自定义
 * @returns 标签配色
 */
export function sourceTagClass(customized: boolean): string {
  return customized ? TONE_CLASS.primary : TONE_CLASS.muted
}

/**
 * 是否显示优先级标签
 *
 * @param priority 优先级
 * @returns 重要和紧急时返回 true
 */
export function isNoticeablePriority(priority?: MESSAGE_PRIORITY): priority is MESSAGE_PRIORITY {
  return priority != null && priority !== MESSAGE_PRIORITY.NORMAL
}
