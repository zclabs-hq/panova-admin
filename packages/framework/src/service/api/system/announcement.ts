import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  AnnouncementBoardPageParams,
  AnnouncementBoardResult,
  AnnouncementCreateParams,
  AnnouncementOptionsResult,
  AnnouncementPageParams,
  AnnouncementRemindParams,
  AnnouncementResult,
  AnnouncementSaveResult,
  AnnouncementStatsParams,
  AnnouncementStatsResult,
  AnnouncementUpdateParams,
  AnnouncementWithdrawParams,
} from './announcement.types'
import type { SystemFileResult } from './file.types'
import { FILE_TRANSFER_TIMEOUT_MS, http } from '@panova/framework/service/request'

// 公告管理按当前工作区读写；我的公告需要个人中心下的“我的消息”权限，可见范围由后端按发布范围计算

/**
 * 分页查询当前工作区的公告
 *
 * @param data 分页和筛选条件
 * @param context 请求上下文，可用取消信号终止过期请求
 * @returns 公告分页结果
 */
export function fetchAnnouncementPage(data: AnnouncementPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<AnnouncementResult>>('/sys/announcement/page', data, { signal: context?.signal })
}

/**
 * 查询公告编辑表单的下拉选项
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 发布场景、接收人可选项和可投放的租户
 */
export function fetchAnnouncementOptions(context?: FetchRequestContext) {
  return http.get<AnnouncementOptionsResult>('/sys/announcement/options', undefined, { signal: context?.signal })
}

/**
 * 查询公告详情
 *
 * @param id 公告 ID
 * @returns 公告，含正文、发布范围和附件
 */
export function fetchAnnouncement(id: string) {
  return http.get<AnnouncementResult>(`/sys/announcement/${id}`)
}

/**
 * 新建公告草稿
 *
 * @param data 公告内容
 * @returns 新公告 ID 与版本号
 */
export function fetchAnnouncementCreate(data: AnnouncementCreateParams) {
  return http.post<AnnouncementSaveResult>('/sys/announcement', data)
}

/**
 * 修改公告；已发布的公告只修正内容类字段
 *
 * @param id 公告 ID
 * @param data 公告内容与版本号
 * @returns 公告 ID 与最新版本号
 */
export function fetchAnnouncementUpdate(id: string, data: AnnouncementUpdateParams) {
  return http.put<AnnouncementSaveResult>(`/sys/announcement/${id}`, data)
}

/**
 * 删除草稿
 *
 * @param id 公告 ID
 * @param version 公告版本号
 */
export function fetchAnnouncementDelete(id: string, version: number) {
  return http.delete<null>(`/sys/announcement/${id}`, {
    data: { version },
  })
}

/**
 * 发布草稿，定时发布时间在将来时进入预约
 *
 * @param id 公告 ID
 * @param version 公告版本号
 */
export function fetchAnnouncementPublish(id: string, version: number) {
  return http.post<null>(`/sys/announcement/${id}/publish`, { version })
}

/**
 * 取消预约，公告回到草稿
 *
 * @param id 公告 ID
 * @param version 公告版本号
 */
export function fetchAnnouncementCancelSchedule(id: string, version: number) {
  return http.post<null>(`/sys/announcement/${id}/cancel-schedule`, { version })
}

/**
 * 撤回已发布的公告
 *
 * @param id 公告 ID
 * @param data 撤回原因与版本号
 */
export function fetchAnnouncementWithdraw(id: string, data: AnnouncementWithdrawParams) {
  return http.post<null>(`/sys/announcement/${id}/withdraw`, data)
}

/**
 * 把已过期或已撤回的公告复制为新草稿
 *
 * @param id 公告 ID
 * @param version 原公告版本号
 * @returns 新草稿 ID
 */
export function fetchAnnouncementRepublish(id: string, version: number) {
  return http.post<string>(`/sys/announcement/${id}/republish`, { version })
}

/**
 * 查询阅读情况
 *
 * @param id 公告 ID
 * @param data 人员筛选和分页，汇总人数不受筛选影响
 * @param context 请求上下文
 * @returns 阅读情况
 */
export function fetchAnnouncementStats(id: string, data: AnnouncementStatsParams, context?: FetchRequestContext) {
  return http.get<AnnouncementStatsResult>(`/sys/announcement/${id}/stats`, data, { signal: context?.signal })
}

/**
 * 导出阅读情况
 *
 * @param id 公告 ID
 * @returns CSV 文件
 */
export function fetchAnnouncementStatsExport(id: string) {
  return http.blob(`/sys/announcement/${id}/stats/export`, { timeout: FILE_TRANSFER_TIMEOUT_MS })
}

/**
 * 提醒未读或未回执的人员
 *
 * @param id 公告 ID
 * @param data 渠道和提醒标识
 * @returns 本次提醒人数，重复提交时为 0
 */
export function fetchAnnouncementRemind(id: string, data: AnnouncementRemindParams) {
  return http.post<number>(`/sys/announcement/${id}/remind`, data)
}

/**
 * 上传公告附件，保存公告后才成为附件
 *
 * @param file 原件
 * @returns 登记后的文件
 */
export function fetchAnnouncementAttachmentUpload(file: File) {
  const form = new FormData()

  form.append('file', file)
  return http.post<SystemFileResult>('/sys/announcement/attachment', form, {
    headers: { 'Content-Type': undefined },
    timeout: FILE_TRANSFER_TIMEOUT_MS,
  })
}

/**
 * 分页查询我能看到的公告
 *
 * @param data 分页和筛选条件
 * @param context 请求上下文
 * @returns 公告分页结果，不含正文
 */
export function fetchAnnouncementBoardPage(data: AnnouncementBoardPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<AnnouncementBoardResult>>('/sys/announcement-board/page', data, { signal: context?.signal })
}

/**
 * 打开一条公告，第一次打开时后端记录已读
 *
 * @param id 公告 ID
 * @returns 公告，含正文和附件
 */
export function fetchAnnouncementBoard(id: string) {
  return http.get<AnnouncementBoardResult>(`/sys/announcement-board/${id}`)
}

/**
 * 提交回执，同时记为已读
 *
 * @param id 公告 ID
 */
export function fetchAnnouncementBoardReceipt(id: string) {
  return http.post<null>(`/sys/announcement-board/${id}/receipt`)
}

/**
 * 读取我能看到的公告的附件
 *
 * @param id 公告 ID
 * @param fileId 文件 ID
 * @returns 原件
 */
export function fetchAnnouncementBoardAttachment(id: string, fileId: string) {
  return http.blob(`/sys/announcement-board/${id}/attachment/${fileId}`, {
    params: { download: true },
    timeout: 0,
  })
}
