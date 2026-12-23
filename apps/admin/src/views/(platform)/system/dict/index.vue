<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { useAuthStore } from '@panova/framework/stores/auth'
import { DictPage, useDictPage } from '@/views/(shared)/system/dict'

// 平台和工作区共用页面主体，但列布局使用不同的表格身份
defineOptions({ name: 'PlatformSystemDict' })

/** 当前身份的字典操作权限 */
const authStore = useAuthStore()

/** 字典页面的列表和编辑流程 */
const ctx = useDictPage({
  dictTableKey: TABLE_KEY.PLATFORM_DICT,
  tableKey: TABLE_KEY.PLATFORM_DICT_ITEMS,
  canManageBuiltin: () => authStore.isPlatformAdmin,
})
</script>

<template>
  <DictPage :ctx="ctx" />
</template>
