<script setup lang="ts">
import type { OperationType } from '@panova/framework/enums'
import type { Component } from 'vue'
import { CircleDot, Database, Paperclip, Pencil, Play, Plus, Share, Trash } from '@lucide/vue'
import { OPERATION_TYPE } from '@panova/framework/enums'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'

/** 圆形标记的尺寸 */
type OperationTypeIconSize = 'sm' | 'md' | 'lg'

// 操作类型的圆形标记：时间线节点和详情标题共用；未经系统的直接修改用琥珀色数据库图标
defineOptions({ name: 'OperationTypeIcon' })

const props = withDefaults(defineProps<{
  /** 操作类型 */
  type: OperationType
  /** 是否为未经系统的直接修改 */
  direct?: boolean
  /** 尺寸：sm 用于悬浮卡，md 用于时间线和列表，lg 用于详情标题 */
  size?: OperationTypeIconSize
  /** 列表中的选中项，标记改用蓝色 */
  active?: boolean
}>(), {
  direct: false,
  size: 'md',
  active: false,
})

/** 各操作类型的图标，上传和删除附件共用回形针 */
const ICONS: Readonly<Record<OperationType, Component>> = Object.freeze({
  [OPERATION_TYPE.CREATE]: Plus,
  [OPERATION_TYPE.UPDATE]: Pencil,
  [OPERATION_TYPE.DELETE]: Trash,
  [OPERATION_TYPE.EXECUTE]: Play,
  [OPERATION_TYPE.EXPORT]: Share,
  [OPERATION_TYPE.FILE_UPLOAD]: Paperclip,
  [OPERATION_TYPE.FILE_REMOVE]: Paperclip,
})

/** 各尺寸的外圈和图标大小 */
const SIZE_CLASS: Readonly<Record<OperationTypeIconSize, string>> = Object.freeze({
  sm: 'size-6 [&>svg]:size-3',
  md: 'size-7 [&>svg]:size-3.5',
  lg: 'size-11 [&>svg]:size-4.5',
})

/** 当前类型的图标；直接修改统一用数据库图标，未知类型用默认圆点 */
const icon = computed(() => props.direct
  ? Database
  : ICONS[props.type] ?? CircleDot)
</script>

<template>
  <span
    :class="cn(
      'row-center shrink-0 rounded-full border bg-background text-muted-foreground',
      SIZE_CLASS[props.size],
      props.active && 'border-primary/35 text-primary',
      props.direct && 'border-warning/35 bg-warning-subtle text-warning',
    )"
    aria-hidden="true"
  >
    <component :is="icon" />
  </span>
</template>
