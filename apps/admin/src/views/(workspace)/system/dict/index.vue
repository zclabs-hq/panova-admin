<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { useAuthStore } from '@panova/framework/stores/auth'
import { DictPage, useDictPage } from '@/views/(shared)/system/dict'

// 字典管理页
defineOptions({ name: 'SystemDict' })

/** 当前身份的字典管理权限 */
const authStore = useAuthStore()

/** 工作区字典页面的查询与编辑流程 */
const ctx = useDictPage({
  dictTableKey: TABLE_KEY.WORKSPACE_DICT,
  tableKey: TABLE_KEY.WORKSPACE_DICT_ITEMS,
  canManageBuiltin: () => authStore.isPlatformAdmin,
})
</script>

<template>
  <DictPage :ctx="ctx" />
</template>
