import type { SystemFileResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { FILE_TYPE } from '@panova/framework/enums'
import { fetchFileThumbnail } from '@panova/framework/service/api'
import { authRequestRevision } from '@panova/framework/service/auth-request-revision'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { onActivated, onDeactivated, onScopeDispose, shallowRef, watch } from 'vue'

interface ThumbnailJob {
  file: SystemFileResult
  controller: AbortController
  done: (url: string | null) => void
}

/** 同时请求的缩略图数量上限，避免一次发起过多请求 */
const THUMBNAIL_CONCURRENCY = 4

/** 缓存的缩略图条数上限 */
const THUMBNAIL_CACHE_ENTRIES = 64

/** 缓存的缩略图总字节数上限 */
const THUMBNAIL_CACHE_BYTES = 8 * 1024 * 1024

/**
 * 缩略图缓存键；文件记录更新后版本号变化，旧缩略图不再命中
 *
 * @param file 图片文件
 * @returns 写入和读取缓存共用的键
 */
function thumbnailKey(file: Pick<SystemFileResult, 'id' | 'version'>): string {
  return `${file.id}:${file.version}`
}

/** 只请求可见卡片的缩略图；缓存超出上限时，先移除最久未使用的图片 */
export function useFileThumbnails() {
  /** 缓存的页面切换到后台后暂停请求，再次显示时恢复 */
  const { state: activePage } = useBoolean(true)

  /** 缩略图接口与原件下载使用同一权限 */
  const auth = useAuthStore()

  /** 文件 ID 和版本对应的缩略图地址及大小，按最近使用排序 */
  const cache = new Map<string, {
    url: string
    size: number
  }>()

  /** 未完成的请求，清空时统一取消 */
  const controllers = new Set<AbortController>()

  /** 等待执行的请求 */
  const queue: ThumbnailJob[] = []

  /** 清空缓存时递增，卡片据此重新请求，不再引用已释放的地址 */
  const revision = shallowRef(0)

  /** 正在执行的请求数 */
  let active = 0

  /** 已缓存缩略图的总字节数 */
  let bytes = 0

  /** 按并发上限取出队列中的请求执行 */
  function pump() {
    while (active < THUMBNAIL_CONCURRENCY && queue.length) {
      const job = queue.shift()

      if (!job)
        break
      if (job.controller.signal.aborted) {
        controllers.delete(job.controller)
        job.done(null)
        continue
      }
      active++
      void render(job).finally(() => {
        active--
        pump()
      })
    }
  }

  /**
   * 请求缩略图并写入缓存；已取消的请求不回写结果
   * @param job 待执行的请求
   */
  async function render(job: ThumbnailJob) {
    try {
      const thumbnail = await fetchFileThumbnail(job.file.id, job.controller.signal)

      job.controller.signal.throwIfAborted()

      const key = thumbnailKey(job.file)

      const url = URL.createObjectURL(thumbnail)

      cache.set(key, { url, size: thumbnail.size })
      bytes += thumbnail.size
      while (cache.size > THUMBNAIL_CACHE_ENTRIES || bytes > THUMBNAIL_CACHE_BYTES) {
        const oldest = cache.entries().next().value

        if (!oldest)
          break
        URL.revokeObjectURL(oldest[1].url)
        bytes -= oldest[1].size
        cache.delete(oldest[0])
      }
      job.done(url)
    }
    catch {
      job.done(null)
    }
    finally {
      controllers.delete(job.controller)
    }
  }

  /**
   * 为图片文件请求缩略图，命中缓存时直接返回；卡片离开可见区域时由调用方取消
   * @param file 当前文件
   * @param target 接收缩略图地址的状态
   */
  function request(file: SystemFileResult, target: Ref<string | null>) {
    // 1. 页面仍显示、有下载权限且文件是图片时才请求缩略图
    const controller = new AbortController()

    if (!activePage.value || !auth.hasPerm('sys:file:download') || file.fileType !== FILE_TYPE.IMAGE)
      return controller

    // 2. 同一文件版本命中缓存时直接复用，并将其移到最近使用的位置
    const key = thumbnailKey(file)

    const cached = cache.get(key)

    if (cached) {
      cache.delete(key)
      cache.set(key, cached)
      target.value = cached.url
      return controller
    }

    // 3. 未命中时加入受并发限制的队列，取消后的结果不再写入卡片
    controllers.add(controller)
    queue.push({
      file,
      controller,
      done: (url) => {
        if (!controller.signal.aborted)
          target.value = url
      },
    })
    pump()
    return controller
  }

  /** 取消所有请求并释放全部缩略图地址 */
  function clear() {
    controllers.forEach(controller => controller.abort())
    controllers.clear()
    queue.splice(0).forEach(job => job.done(null))
    cache.forEach(entry => URL.revokeObjectURL(entry.url))
    cache.clear()
    bytes = 0
    revision.value++
  }

  watch(authRequestRevision, clear)
  onActivated(() => {
    activePage.value = true
  })
  onDeactivated(() => {
    activePage.value = false
    clear()
  })
  onScopeDispose(clear)
  return { request, clear, revision, activePage }
}

export type FileThumbnails = ReturnType<typeof useFileThumbnails>
