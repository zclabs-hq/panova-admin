<script setup lang="ts">
import type { UseRecycleBinPageReturn } from '../composables/useRecycleBinPage'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import RecycleBinSnapshotSheet from './RecycleBinSnapshotSheet.vue'
import RecycleBinTable from './RecycleBinTable.vue'

/** 回收站共享页面组件接收已初始化的页面上下文 */
interface Props {
  /** 回收站列表、抽屉与确认操作上下文 */
  ctx: UseRecycleBinPageReturn
}

// 通用回收站共享页面，供平台后台与租户工作区入口各自传入独立 tableKey 复用
defineOptions({ name: 'RecycleBinPage' })

const props = defineProps<Props>()

const { t } = useI18n()
</script>

<template>
  <PageMain>
    <RecycleBinTable :ctx="props.ctx" />

    <!-- 删除快照只读预览抽屉 -->
    <RecycleBinSnapshotSheet :ctx="props.ctx" />

    <!-- 恢复二次确认弹窗 -->
    <ConfirmDialog
      :ctx="props.ctx.restore.dialog"
      :destructive="false"
      :title="t('page.system.recycleBin.restoreTitle')"
      :ok-text="t('page.system.recycleBin.restore')"
    />

    <!-- 彻底删除的二次确认弹窗，删除后无法恢复 -->
    <ConfirmDialog
      :ctx="props.ctx.purge.dialog"
      :title="t('page.system.recycleBin.purgeTitle')"
      :ok-text="t('page.system.recycleBin.purge')"
    />
  </PageMain>
</template>
