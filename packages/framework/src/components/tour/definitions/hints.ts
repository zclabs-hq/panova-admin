import { useAppStore } from '@panova/framework/stores/app'

/**
 * 多条提示按当前语言拼成一段说明
 *
 * @param hints 提示文案
 * @returns 拼接后的说明
 */
export function joinHints(hints: string[]) {
  return hints.join(useAppStore().locale === 'zh-CN'
    ? '。'
    : ' ')
}
