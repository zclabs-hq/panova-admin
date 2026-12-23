import type { BusinessFileOwnerParams, FileUploadPrepareOutcome } from '@panova/framework/service/api'

/** 上传队列中单个文件的状态 */
export type AttachmentUploadStatus = 'waiting' | 'uploading' | 'confirming' | 'done' | 'failed' | 'rejected'

/** 上传所属单据，比附件接口参数多出单号 */
export interface AttachmentUploadOwner extends BusinessFileOwnerParams {
  /** 业务单号，用于任务标题和附件登记 */
  businessNo?: string
}

/** 上传队列中的一个文件，字节进度只保存在前端内存中 */
export interface AttachmentUploadEntry {
  /** 前端递增序号 */
  key: number
  /** 所属批次 */
  batchKey: number
  /** 在本批中的序号，与准备请求的顺序一致 */
  index: number
  /** 所属单据的键，弹框据此筛出本单据的队列 */
  ownerKey: string
  /** 所属上传任务，准备接口返回后才有；任务入口据此找到本页的字节进度和失败文件 */
  taskId?: string
  /** 原件，失败后重试时再次使用 */
  file: File
  status: AttachmentUploadStatus
  /** 已上传比例，范围 0 到 100 */
  percent: number
  /** 失败或不合格的原因 */
  reason?: string
  /** 登记成功后的文件 ID，上传方据此把本次上传的文件写回自己的控件 */
  fileId?: string
}

/** 一批上传，对应后端的一条上传任务；进行状态看本批还有没有没传完的文件 */
export interface UploadBatch {
  /** 前端递增序号 */
  key: number
  /** 准备接口返回后才有 */
  taskId?: string
  owner: AttachmentUploadOwner
  category?: string
  /** 发起时的登录身份，身份变化后不再处理迟到的结果 */
  identity: string
  /** 取消本批全部请求 */
  controller: AbortController
}

/** 准备通过、等待上传的文件 */
export interface AcceptedUpload {
  /** 队列中的文件 */
  entry: AttachmentUploadEntry
  /** 准备结果，直传时带预签名地址 */
  outcome: FileUploadPrepareOutcome
}

/** 上传任务在前端内存中的进度 */
export interface AttachmentUploadProgress {
  /** 本批整体进度，范围 0 到 100 */
  percent: number
  /** 正在上传的文件名 */
  current?: string
}

/** 还没传完的文件状态：等待、上传中或等待确认 */
const PENDING_UPLOAD_STATUSES: readonly AttachmentUploadStatus[] = Object.freeze(['waiting', 'uploading', 'confirming'])

/**
 * 判断文件是否还没传完
 *
 * @param entry 队列中的文件
 * @returns 等待、上传中或等待确认时为 true
 */
export function isUploadPending(entry: Pick<AttachmentUploadEntry, 'status'>): boolean {
  return PENDING_UPLOAD_STATUSES.includes(entry.status)
}

/** 上传失败的文件状态：网络中断或被服务端拒绝 */
const FAILED_UPLOAD_STATUSES: readonly AttachmentUploadStatus[] = Object.freeze(['failed', 'rejected'])

/**
 * 判断文件是否上传失败
 *
 * @param entry 队列中的文件
 * @returns 网络中断或被服务端拒绝时为 true
 */
export function isUploadFailed(entry: Pick<AttachmentUploadEntry, 'status'>): boolean {
  return FAILED_UPLOAD_STATUSES.includes(entry.status)
}

/**
 * 附件所属单据的键
 *
 * @param owner 附件所属单据
 * @returns 业务模块、类型和单据 ID 拼成的键
 */
export function attachmentOwnerKey(owner: BusinessFileOwnerParams): string {
  return [owner.businessModule, owner.businessType, owner.businessId].join(':')
}

/**
 * 附件弹窗、业务表单和后台上传按同一单据刷新列表
 *
 * @param owner 附件所属单据
 * @returns 附件列表查询键
 */
export function attachmentListKey(owner: BusinessFileOwnerParams) {
  return [
    'business-attachments',
    owner.businessModule,
    owner.businessType,
    owner.businessId,
  ]
}
