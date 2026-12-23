<script setup lang="ts">
import type { TenantOption } from '@panova/framework/service/api'
import { BuildingComplex, Check, Search } from '@lucide/vue'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 登录第二步，为多租户成员选择目标租户
defineOptions({ name: 'LoginTenantChoice' })

const props = defineProps<{
  /** 当前账号可进入的租户列表 */
  tenants: TenantOption[]
  /** 是否正在签发所选租户的正式登录凭证 */
  loading?: boolean
}>()

const emit = defineEmits<{
  /** 用户确认的目标租户 ID */
  (event: 'confirm', tenantId: string): void
}>()

const { t } = useI18n()

/** 用于过滤租户名称的搜索关键词 */
const keyword = ref('')

/** 按搜索词过滤后的可见租户候选 */
const filteredTenants = computed<TenantOption[]>(() => {
  const normalized = keyword.value.trim().toLowerCase()

  if (!normalized) {
    return props.tenants
  }
  return props.tenants.filter(tenant => tenant.tenantName.toLowerCase().includes(normalized))
})

/** 当前高亮选中的租户 ID，尚未选择时为空 */
const selectedTenantId = ref<Nullable<string>>(null)

/**
 * 生成登录租户选项的显示名称，缺少名称时使用默认文案
 * @param tenant 需要格式化展示名称的租户候选
 */
function displayName(tenant: TenantOption): string {
  return tenant.tenantName || t('auth.tenantWorkspace')
}

/**
 * 判断租户是否为当前登录选择项
 * @param tenantId 用户准备选中或确认的租户 ID
 */
function isSelected(tenantId: string): boolean {
  return selectedTenantId.value === tenantId
}

// 当前选中项被搜索条件过滤掉时，自动选中结果中的第一项
watch(
  filteredTenants,
  (list) => {
    if (!list.length) {
      selectedTenantId.value = null
      return
    }

    const stillVisible = selectedTenantId.value != null
      && list.some(tenant => tenant.tenantId === selectedTenantId.value)

    if (!stillVisible) {
      selectedTenantId.value = list[0].tenantId
    }
  },
  { immediate: true },
)

/**
 * 选择登录后要进入的租户
 *
 * @param tenantId 目标租户 ID
 */
function handleSelectTenant(tenantId: string) {
  if (props.loading) {
    return
  }
  selectedTenantId.value = tenantId
}

/** 确认租户选择并继续完成登录 */
function handleConfirmTenant() {
  if (props.loading || selectedTenantId.value == null) {
    return
  }
  emit('confirm', selectedTenantId.value)
}
</script>

<template>
  <!-- 固定面板高度，避免账密与租户选择步骤切换时布局变化 -->
  <div class="login-choice-viewport col gap-shell">
    <div class="col gap-base">
      <TextInput
        v-model="keyword"
        :placeholder="t('auth.tenantSearchPlaceholder')"
        :disabled="props.loading"
        clearable
        size="md"
        class="w-full"
      >
        <template #prefix>
          <Search class="size-4" aria-hidden="true" />
        </template>
      </TextInput>

      <!-- 列表区固定高度：无论租户数量多少视觉占位都一样，超出部分内部滚动 -->
      <div class="login-choice-list">
        <ul v-if="filteredTenants.length" class="-mr-1 col h-full gap-1 overflow-y-auto pr-1">
          <li v-for="tenant in filteredTenants" :key="tenant.tenantId">
            <PlainButton
              :class="cn(
                'group row w-full gap-tight rounded-md border p-tight text-left transition-colors',
                'disabled:cursor-not-allowed disabled:opacity-60',
                isSelected(tenant.tenantId)
                  ? 'border-primary bg-selection text-selection-foreground'
                  : 'border-border bg-card hover:border-primary/40 hover:bg-accent',
              )"
              :disabled="props.loading"
              :aria-pressed="isSelected(tenant.tenantId)"
              @click="handleSelectTenant(tenant.tenantId)"
            >
              <BuildingComplex
                :class="cn(
                  'size-4 shrink-0',
                  isSelected(tenant.tenantId) ? 'text-selection-foreground' : 'text-muted-foreground',
                )"
                aria-hidden="true"
              />
              <p
                :class="cn(
                  'min-w-0 flex-1 truncate text-sm font-medium',
                  isSelected(tenant.tenantId) ? 'text-selection-foreground' : 'text-foreground',
                )"
              >
                {{ displayName(tenant) }}
              </p>
              <Check v-if="isSelected(tenant.tenantId)" class="size-4 shrink-0 text-selection-foreground" aria-hidden="true" />
            </PlainButton>
          </li>
        </ul>
        <!-- 搜索无结果时保持列表区域高度，避免确认按钮位置上移 -->
        <div v-else class="row-center h-full">
          <p class="text-caption-muted">
            {{ t('auth.tenantSearchEmpty') }}
          </p>
        </div>
      </div>
    </div>

    <LoadingButton
      class="h-control-prominent w-full"
      :loading="props.loading"
      :disabled="selectedTenantId == null"
      @click="handleConfirmTenant"
    >
      <template #icon>
        <BuildingComplex aria-hidden="true" />
      </template>
      {{ t('auth.tenantConfirm') }}
    </LoadingButton>
  </div>
</template>

<style scoped>
/* 与 LoginForm 保持等高，空列表不收缩；LoginForm 高度调整时需同步 */
.login-choice-viewport {
  min-height: 26.5rem;
}

/* 列表固定高度，让搜索框、列表和按钮填满 26.5rem，与 LoginForm 对齐
   超出部分在内部滚动 */
.login-choice-list {
  height: 18.75rem;
}
</style>
