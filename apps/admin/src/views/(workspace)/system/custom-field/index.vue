<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import CustomFieldOperateSheet from './components/CustomFieldOperateSheet.vue'
import CustomFieldTable from './components/CustomFieldTable.vue'
import { useCustomFieldPage } from './composables/useCustomFieldPage'

// 租户自定义字段管理页
defineOptions({ name: 'SystemCustomField' })

const { t } = useI18n()

/** 自定义字段列表与操作流程 */
const ctx = useCustomFieldPage()
</script>

<template>
  <PageMain>
    <CustomFieldTable :ctx="ctx" />

    <CustomFieldOperateSheet
      :form="ctx.page.form"
      :entity-options="ctx.entityOptions.value"
      :supports-field-permission-map="ctx.supportsFieldPermissionMap.value"
      :field-type-options="ctx.fieldTypeDict.options.value"
      :default-entity-code="ctx.page.table.searchParams.value.entityCode"
    />

    <ConfirmDialog
      :ctx="ctx.page.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
