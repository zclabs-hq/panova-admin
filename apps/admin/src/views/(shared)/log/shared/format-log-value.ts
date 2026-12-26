import { EMPTY_VALUE_PLACEHOLDER, formatIpRegion, joinDisplayParts } from '@panova/utils/display'

/**
 * 客户端 IP 与归属地按实际有值的部分组合，避免留下多余分隔符
 * @param ip 日志记录中的 IP 地址，可为空
 * @param region IP 地区查询得到的名称，可为空
 */
export function formatLogClient(ip: Nullable<string>, region: Nullable<string>): string {
  return joinDisplayParts([
    ip?.trim(),
    formatIpRegion(region),
  ]) || EMPTY_VALUE_PLACEHOLDER
}
