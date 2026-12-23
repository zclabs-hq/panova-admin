<script setup lang="ts">
import { CircleCheck, CircleMinus } from '@lucide/vue'
import { LabeledCheckbox } from '@panova/framework/components/form'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { DEMO_PERMISSIONS, usePermissionPlayground } from './composables/usePermissionPlayground'

// 权限演示页
defineOptions({ name: 'PlaygroundPermission' })

const { t } = useI18n()

/** 模拟权限与当前账号的真实权限 */
const { visiblePermissions, realPermissions, isPlatformAdmin, isGranted, setGranted } = usePermissionPlayground()
</script>

<template>
  <!-- 权限演示页：模拟按钮权限显隐，对照当前账号的真实权限 -->
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.permission')" :description="t('page.playground.permission.subtitle')" />

    <!-- 模拟权限：勾选后右侧工具栏按钮立即出现或消失 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.permission.simulateTitle') }}
      </h2>
      <div class="grid gap-base md:grid-cols-[18rem_1fr]">
        <div class="col gap-tight rounded-lg border p-base">
          <span class="text-label-muted">{{ t('page.playground.permission.grantedCodes') }}</span>
          <LabeledCheckbox
            v-for="item in DEMO_PERMISSIONS"
            :key="item.code"
            :model-value="isGranted(item.code)"
            @update:model-value="(value) => setGranted(item.code, value)"
          >
            <span class="font-mono text-sm">{{ item.code }}</span>
          </LabeledCheckbox>
        </div>
        <div class="col gap-tight rounded-lg border p-base">
          <span class="text-label-muted">{{ t('page.playground.permission.toolbar') }}</span>
          <div v-if="visiblePermissions.length > 0" class="row flex-wrap gap-tight">
            <Button
              v-for="item in visiblePermissions"
              :key="item.code"
              size="sm"
              :variant="item.code.endsWith(':delete') ? 'destructive' : 'outline'"
            >
              <component :is="item.icon" class="size-4" aria-hidden="true" />
              {{ t(item.labelKey) }}
            </Button>
          </div>
          <!-- 工具栏里的一行提示，不用占块的空状态 -->
          <p v-else class="row min-h-control text-caption-muted">
            {{ t('page.playground.permission.noButton') }}
          </p>
        </div>
      </div>
      <p class="rounded-md bg-muted/50 px-base py-tight text-caption-muted">
        {{ t('page.playground.permission.usageNote') }}
      </p>
    </section>

    <!-- 当前账号：hasPerm 的真实判断结果 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.permission.currentTitle') }}
      </h2>
      <div class="col divide-y rounded-lg border">
        <div class="row-between gap-base px-base py-tight">
          <span class="text-sm">{{ t('page.playground.permission.platformAdmin') }}</span>
          <span class="text-description-muted">{{ isPlatformAdmin ? t('common.yes') : t('common.no') }}</span>
        </div>
        <div v-for="item in realPermissions" :key="item.code" class="row-between gap-base px-base py-tight">
          <code class="font-mono text-sm">{{ item.code }}</code>
          <span class="row-inline gap-1 text-sm" :class="item.granted ? 'text-success' : 'text-muted-foreground'">
            <component :is="item.granted ? CircleCheck : CircleMinus" class="size-3.5" aria-hidden="true" />
            {{ item.granted ? t('page.playground.permission.granted') : t('page.playground.permission.denied') }}
          </span>
        </div>
      </div>
    </section>
  </PageMain>
</template>
