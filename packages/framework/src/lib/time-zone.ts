import { ref } from 'vue'

/** 没配置个人时区时使用的地区时区标识，例如 Asia/Shanghai，和后端默认值相同 */
export const DEFAULT_TIME_ZONE = 'Asia/Shanghai'

/** 租户到期这类纯日期使用的固定业务日界，不随查看者的时区变化 */
export const BUSINESS_DATE_ZONE = 'Asia/Shanghai'

/** 当前身份生效的时区，供所有日期展示和输入同步使用 */
const activeTimeZone = ref(DEFAULT_TIME_ZONE)

/**
 * 读取当前生效时区；组件在渲染时调用，时区变化后会跟着刷新
 *
 * @returns 当前地区时区标识
 */
export function getActiveTimeZone(): string {
  return activeTimeZone.value
}

/**
 * 切换当前生效时区；空白或浏览器不支持的值回到上海，避免日期格式化失败
 * 设置草稿仍保留服务端原值，页面可提示用户重新选择
 *
 * @param zone 后端下发的时区；空表示恢复默认
 */
export function setActiveTimeZone(zone: string): void {
  activeTimeZone.value = zone && isBrowserTimeZone(zone)
    ? zone
    : DEFAULT_TIME_ZONE
}

/**
 * 用实际的时区格式化检查浏览器是否接受这个 ID
 * 不拿 supportedValuesOf 的列表做全集，别名能构造成功就保留
 *
 * @param id 地区时区标识
 * @returns 当前环境能用这个标识构造格式化时返回 true
 */
export function isBrowserTimeZone(id: string): boolean {
  if (id === 'UTC')
    return true
  try {
    new Intl.DateTimeFormat('en', { timeZone: id }).format()
    return true
  }
  catch {
    return false
  }
}

/**
 * 选项文案带上标识，避免只剩名称和偏移时多条时区看起来一样
 *
 * @param id 时区标识
 * @param name 显示名
 * @param offset 当前偏移
 * @returns 选择器上的文案
 */
export function formatTimeZoneOptionLabel(id: string, name: string, offset: string): string {
  return `${id} ${name}（${offset}）`
}
