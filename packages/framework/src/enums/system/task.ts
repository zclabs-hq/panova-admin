import type { TaskStatus } from '../generated'
import { TASK_STATUS } from '../generated'

/**
 * 判断任务是否还在进行
 *
 * @param status 接口返回的任务状态
 * @returns 排队或执行中时为 true
 */
export function isTaskActive(status: TaskStatus): boolean {
  return status === TASK_STATUS.PENDING || status === TASK_STATUS.RUNNING
}

/**
 * 判断任务是否失败，或执行完但有文件失败
 *
 * @param task 任务的状态和失败文件数
 * @param task.status 任务状态
 * @param task.failed 失败的文件数
 * @returns 整体失败或有失败文件时为 true
 */
export function hasTaskFailure(task: { status: TaskStatus, failed: number }): boolean {
  return task.status === TASK_STATUS.FAILED || task.failed > 0
}
