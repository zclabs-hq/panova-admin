<script setup lang="ts">
import type { SystemFileResult } from '@panova/framework/service/api'
import type { FileThumbnails } from '../composables/useFileThumbnails'
import { File } from '@lucide/vue'
import { useTemplateRef } from 'vue'
import { useFileThumbnail } from '../composables/useFileThumbnail'

// 文件缩略图，进入可视区后才加载
defineOptions({ name: 'FileThumbnail' })

const props = defineProps<{
  /** 当前文件原件的公开信息 */
  file: SystemFileResult
  /** 页面共用的缩略图队列 */
  thumbnails: FileThumbnails
}>()

const element = useTemplateRef<HTMLElement>('element')

/** 缩略图的 Blob 地址，未加载时为 null */
const url = useFileThumbnail(element, () => props.file, props.thumbnails)
</script>

<template>
  <div ref="element" class="row-center aspect-video overflow-hidden rounded bg-muted">
    <img v-if="url" :src="url" alt="" class="size-full object-contain" loading="lazy">
    <File v-else class="size-10 text-muted-foreground" aria-hidden="true" />
  </div>
</template>
