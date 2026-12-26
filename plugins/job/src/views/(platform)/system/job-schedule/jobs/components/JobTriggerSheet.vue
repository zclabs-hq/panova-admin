<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { JobTaskResult } from '#/service/api'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Textarea } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { isJobExecutorAddress, joinJobAddressList } from '../../shared'

// 手动触发任务抽屉
defineOptions({ name: 'JobTriggerSheet' })

const props = withDefaults(defineProps<{
  /** 手动执行抽屉是否打开 */
  open: boolean
  /** 当前任务 */
  job: JobTaskResult | null
  /** 手动执行请求是否进行中 */
  saving?: boolean
  /** 当前任务所属执行器组的注册地址 */
  addresses?: string[]
  /** 地址列表正在刷新 */
  addressLoading?: boolean
  /** 地址读取失败，可重试或手动输入 */
  addressFailed?: boolean
}>(), {
  saving: false,
  addresses: () => [],
  addressLoading: false,
  addressFailed: false,
})

const emit = defineEmits<{
  /** 抽屉开关变化 */
  'update:open': [value: boolean]
  /** 提交执行参数和指定地址 */
  'submit': [executorParam: string, addressList: string]
  /** 重新读取当前执行器组地址 */
  'retryAddresses': []
}>()

const { t } = useI18n()

/** 当前用户的权限 */
const authStore = useAuthStore()

/** 分组外地址会收到执行器令牌和 GLUE 源码，后端要求执行器编辑权限，这里只决定是否提供手动输入 */
const canUseCustomAddress = computed(() => authStore.hasPerm('job:executor:update'))

/** 抽屉的双向开关 */
const sheetOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

/** 字段标签与输入框共用的作用域 */
const formId = useId()

/** 手动执行使用的任务参数 */
const executorParam = ref('')

/** 本次执行的候选地址，选择顺序决定原生路由看到的列表顺序 */
const selectedAddresses = ref<string[]>([])

/** 下拉中的本地搜索或待加入的手动地址 */
const addressSearch = ref('')

/** 已选项始终保留，新增手动地址只作为本次候选，不注册到服务端 */
const addressOptions = computed<SelectOption<string>[]>(() => {
  const query = addressSearch.value.trim()

  // 已选地址在前，避免刷新或过滤改变 FIRST 等路由的候选顺序
  const known = [
    ...new Set([
      ...selectedAddresses.value,
      ...props.addresses,
    ]),
  ]

  const selected = new Set(selectedAddresses.value)

  // 其余选项在本地过滤，不对输入的 URL 发起探测
  const options = known
    .filter(address => selected.has(address) || address.toLowerCase().includes(query.toLowerCase()))
    .map(address => ({ value: address, label: address }))

  if (canUseCustomAddress.value && isJobExecutorAddress(query) && !known.includes(query)) {
    options.push({
      value: query,
      label: t('page.job.useAddress', { address: query }),
    })
  }
  return options
})

watch([
  () => props.open,
  () => props.job?.id,
], ([open]) => {
  if (open) {
    executorParam.value = props.job?.executorParam ?? ''
    selectedAddresses.value = []
    addressSearch.value = ''
  }
})

/** 保存期间不重复派发，参数按输入原样交给父页面 */
function handleSubmit() {
  if (!props.job || props.saving)
    return
  emit('submit', executorParam.value, joinJobAddressList(selectedAddresses.value))
}
</script>

<template>
  <FormSheet v-model:open="sheetOpen" :content-id="formId" :title="t('page.job.trigger')" width="sm" :ok-text="t('page.job.trigger')" :loading="props.saving" @submit="handleSubmit">
    <div class="col gap-loose">
      <div v-if="props.job" class="row-between min-w-0 gap-tight rounded-md bg-muted/50 p-tight">
        <span class="min-w-0 truncate font-medium">{{ props.job.name }}</span>
        <span class="shrink-0 text-caption-muted">#{{ props.job.id }}</span>
      </div>
      <p class="text-description-muted">
        {{ t('page.job.triggerHint') }}
      </p>
      <FormSection :title="t('page.job.execution')">
        <FormGrid :columns="1">
          <FormField :id="`${formId}-executorParam`" :label="t('page.job.param')">
            <template #default="{ control }">
              <Textarea v-bind="control" v-model="executorParam" class="min-h-32 font-mono" :disabled="props.saving" />
            </template>
          </FormField>
          <FormField :id="`${formId}-addressList`" :label="t('page.job.addresses')" :hint="t('page.job.addressRoutingHint')">
            <template #default="{ control }">
              <OptionSelect
                v-bind="control"
                v-model="selectedAddresses"
                :options="addressOptions"
                clearable
                multiple
                search-mode="remote"
                :loading="props.addressLoading"
                :disabled="props.saving"
                :placeholder="t('page.job.addressPickerPlaceholder')"
                :search-placeholder="t('page.job.addressSearchPlaceholder')"
                @search="value => addressSearch = value"
              >
                <template #option="{ option }">
                  <span class="min-w-0 truncate" :title="option.value">{{ option.label }}</span>
                </template>
                <template #empty>
                  {{ t('page.job.addressPickerEmpty') }}
                </template>
                <template #footer>
                  <p class="border-t p-tight text-caption-muted">
                    {{ canUseCustomAddress ? t('page.job.manualAddressHint') : t('page.job.manualAddressDenied') }}
                  </p>
                </template>
              </OptionSelect>
              <div v-if="props.addressFailed" class="row flex-wrap gap-base text-sm text-destructive" role="alert">
                {{ t('page.job.addressLoadFailed') }}
                <LoadingButton variant="outline" size="sm" :loading="props.addressLoading" :disabled="props.saving" @click="emit('retryAddresses')">
                  {{ t('common.retry') }}
                </LoadingButton>
              </div>
            </template>
          </FormField>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
