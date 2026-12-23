<script setup lang="ts" generic="TDetail, TForm">
import type { RecordDefinition } from './definition'
import { ArrowLeft } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { defineAsyncComponent, proxyRefs, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRecordPage } from './composables/useRecordPage'

// 全站唯一的记录页：按父页面 record.ts 的声明，在独立页签里新建（id 为 new）或编辑一条记录
defineOptions({ name: 'RecordPage' })

const props = defineProps<Props>()

interface Props {
  /** 父页面目录下 `record.ts` 的声明 */
  definition: RecordDefinition<TDetail, TForm>
}

const { t } = useI18n()

/** 字段区的稳定 ID，提交校验失败时用于定位首个错误字段 */
const formId = useId()

/** 读取、表单与保存流程 */
const ctx = proxyRefs(useRecordPage(props.definition, formId))

/** 页面的字段组件按需加载 */
const RecordFields = defineAsyncComponent(props.definition.fields)
</script>

<template>
  <PageMain class="gap-base">
    <!-- 标题行：返回按钮、标题与说明，右侧是取消和保存 -->
    <div class="row gap-tight">
      <ActionIconButton :tight="false" :label="t('common.goBack')" @click="ctx.close()">
        <ArrowLeft aria-hidden="true" />
      </ActionIconButton>
      <PageTitle :title="ctx.title" :description="ctx.description" class="min-w-0 flex-1">
        <template #actions>
          <Button variant="outline" type="button" size="sm" @click="ctx.close()">
            {{ t('common.cancel') }}
          </Button>
          <LoadingButton
            v-if="ctx.canSubmit"
            size="sm"
            :loading="ctx.submitting"
            :disabled="ctx.loading"
            @click="ctx.form.handleSubmit()"
          >
            {{ t('common.save') }}
          </LoadingButton>
        </template>
      </PageTitle>
    </div>

    <!-- 字段区：超出高度时内部滚动，读取详情时用字段骨架代替，避免先露出默认值 -->
    <div :id="formId" class="scroll-y-fill">
      <LoadingState v-if="ctx.loading" kind="form" :rows="6" :columns="2" />
      <RecordFields v-show="!ctx.loading" :form="ctx.form" :form-id="formId" />
    </div>
  </PageMain>
</template>
