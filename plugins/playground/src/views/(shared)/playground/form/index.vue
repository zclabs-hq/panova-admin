<script setup lang="ts">
import { PanelRight, SquareStack } from '@lucide/vue'
import { FormField } from '@panova/framework/components/form'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PlaygroundFormDialog from './components/PlaygroundFormDialog.vue'
import PlaygroundFormSheet from './components/PlaygroundFormSheet.vue'

// 表单演示页，含抽屉表单、弹窗表单和字段布局
defineOptions({ name: 'PlaygroundForm' })

const { t } = useI18n()

/** 抽屉表单开关 */
const { state: sheetOpen, setTrue: showSheet } = useBoolean()

/** 弹窗表单开关 */
const { state: dialogOpen, setTrue: showDialog } = useBoolean()

/** 字段布局示例的输入值 */
const layoutValue = ref('')

/** 打开抽屉表单示例 */
function handleOpenSheet() {
  showSheet()
}

/** 打开弹窗表单示例 */
function handleOpenDialog() {
  showDialog()
}
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.form')" :description="t('page.playground.form.subtitle')" />

    <!-- 表单的两种展示方式：字段多用抽屉，字段少用弹窗 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.form.containerTitle') }}
      </h2>
      <div class="grid gap-base md:grid-cols-2">
        <div class="col gap-base rounded-lg border p-loose">
          <div class="col gap-tight">
            <div class="row gap-tight">
              <PanelRight class="size-4 text-primary" aria-hidden="true" />
              <span class="text-title-compact">{{ t('page.playground.form.sheetTitle') }}</span>
            </div>
            <p class="text-description-muted">
              {{ t('page.playground.form.sheetDesc') }}
            </p>
          </div>
          <Button class="self-start" size="sm" @click="handleOpenSheet">
            {{ t('page.playground.form.open') }}
          </Button>
        </div>
        <div class="col gap-base rounded-lg border p-loose">
          <div class="col gap-tight">
            <div class="row gap-tight">
              <SquareStack class="size-4 text-primary" aria-hidden="true" />
              <span class="text-title-compact">{{ t('page.playground.form.dialogTitle') }}</span>
            </div>
            <p class="text-description-muted">
              {{ t('page.playground.form.dialogDesc') }}
            </p>
          </div>
          <Button class="self-start" size="sm" @click="handleOpenDialog">
            {{ t('page.playground.form.open') }}
          </Button>
        </div>
      </div>
    </section>

    <!-- 字段布局：纵向用于表单，横向用于设置页这类标签较短的场景 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.form.layoutTitle') }}
      </h2>
      <div class="grid gap-base rounded-lg border p-loose md:grid-cols-2">
        <FormField id="playground-form-vertical" v-slot="{ control }" :label="t('page.playground.form.layoutVertical')" :hint="t('page.playground.form.layoutHint')">
          <TextInput v-bind="control" v-model="layoutValue" />
        </FormField>
        <FormField id="playground-form-horizontal" v-slot="{ control }" layout="horizontal" :label="t('page.playground.form.layoutHorizontal')" :errors="t('page.playground.form.layoutError')">
          <TextInput v-bind="control" v-model="layoutValue" />
        </FormField>
      </div>
    </section>

    <PlaygroundFormSheet v-model:open="sheetOpen" />
    <PlaygroundFormDialog v-model:open="dialogOpen" />
  </PageMain>
</template>
