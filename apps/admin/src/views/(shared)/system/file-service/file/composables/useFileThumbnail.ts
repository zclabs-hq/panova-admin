import type { SystemFileResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter, Ref } from 'vue'
import type { FileThumbnails } from './useFileThumbnails'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useIntersectionObserver } from '@vueuse/core'
import { onScopeDispose, shallowRef, toValue, watch } from 'vue'

/**
 * 卡片进入可见区域时请求缩略图，离开时取消
 * @param element 缩略图容器
 * @param file 当前文件
 * @param thumbnails 页面共用的缩略图队列
 */
export function useFileThumbnail(element: Ref<HTMLElement | null>, file: MaybeRefOrGetter<SystemFileResult>, thumbnails: FileThumbnails) {
  /** 缩略图的 Blob 地址 */
  const url = shallowRef<string | null>(null)

  /** 当前卡片是否位于可见区域 */
  const { state: visible } = useBoolean()

  /** 监听卡片是否可见 */
  const { stop } = useIntersectionObserver(element, (entries) => {
    visible.value = entries[0]?.isIntersecting ?? false
  })

  watch([
    visible,
    () => toValue(file).id,
    thumbnails.revision,
    thumbnails.activePage,
  ], (_, __, onCleanup) => {
    url.value = null
    if (!visible.value)
      return

    const request = thumbnails.request(toValue(file), url)

    onCleanup(() => request.abort())
  })
  onScopeDispose(stop)
  return url
}
