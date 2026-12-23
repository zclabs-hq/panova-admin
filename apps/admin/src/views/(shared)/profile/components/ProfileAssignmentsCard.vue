<script setup lang="ts">
import type { UseProfileAssignmentsReturn } from '../composables/useProfileAssignments'
import { Star } from '@lucide/vue'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getDeptName, getOrgName, getPositionName, getPositionRowKey } from '../shared'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 个人中心组织归属卡：组织、部门、岗位各占一行，左侧分类、右侧条目，主归属标星，其余条目可设为主
defineOptions({ name: 'ProfileAssignmentsCard' })

const props = defineProps<Props>()

interface Props {
  /** 归属查询、分组和主归属切换流程 */
  ctx: UseProfileAssignmentsReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 组织或岗位查询仍在加载时显示占位 */
const loading = computed(() => props.ctx.orgLoading.value || props.ctx.positionLoading.value)
</script>

<template>
  <ProfileSectionCard
    :title="t('page.profile.assignmentTitle')"
    :description="t('page.profile.assignmentDesc')"
  >
    <div v-if="loading" class="col gap-tight py-tight">
      <Skeleton v-for="index in 3" :key="index" class="h-control" />
    </div>

    <!-- 组织、部门、岗位三行，靠左侧分类标签区分，不加分割线 -->
    <div v-else class="col gap-tight py-tight">
      <div class="flex flex-wrap items-start gap-x-base">
        <span class="row min-h-control w-14 shrink-0 text-description-muted">
          {{ t('page.profile.orgSection') }}
        </span>
        <div class="min-w-0 flex-1">
          <p v-if="props.ctx.orgs.value.length === 0" class="row min-h-control text-description-muted">
            {{ t('page.profile.noOrgs') }}
          </p>
          <div v-for="item in props.ctx.orgs.value" :key="item.id" class="row min-h-control gap-tight">
            <span class="min-w-0 flex-1 truncate text-sm text-foreground" :title="getOrgName(item)">
              {{ getOrgName(item) }}
            </span>
            <span v-if="isEnabled(item.primaryFlag)" class="row-inline shrink-0 gap-1 text-xs text-primary">
              <Star class="size-3 fill-current" />
              {{ t('page.profile.primaryOrg') }}
            </span>
            <Button
              v-else-if="authStore.hasPerm('sys:user:me:org:primary')"
              type="button"
              variant="ghost"
              size="sm"
              class="-mr-tight h-control-tight shrink-0 px-tight text-xs"
              :disabled="props.ctx.setPrimaryOrgPending.value"
              @click="props.ctx.handleSetPrimaryOrg(item.orgId)"
            >
              {{ t('common.setPrimary') }}
            </Button>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-start gap-x-base">
        <span class="row min-h-control w-14 shrink-0 text-description-muted">
          {{ t('page.profile.deptSection') }}
        </span>
        <div class="min-w-0 flex-1">
          <p v-if="props.ctx.depts.value.length === 0" class="row min-h-control text-description-muted">
            {{ t('page.profile.noDepts') }}
          </p>
          <div v-for="item in props.ctx.depts.value" :key="item.id" class="row min-h-control gap-tight">
            <span class="min-w-0 truncate text-sm text-foreground" :title="item.name">
              {{ item.name }}
            </span>
            <span
              v-if="isEnabled(item.principalFlag)"
              class="row-inline min-h-control-tight shrink-0 rounded-md border px-tight text-label-muted"
            >
              {{ t('page.profile.principal') }}
            </span>
            <span class="flex-1" />
            <span v-if="isEnabled(item.primaryFlag)" class="row-inline shrink-0 gap-1 text-xs text-primary">
              <Star class="size-3 fill-current" />
              {{ t('page.profile.primaryDept') }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-start gap-x-base">
        <span class="row min-h-control w-14 shrink-0 text-description-muted">
          {{ t('page.profile.positionSection') }}
        </span>
        <div class="min-w-0 flex-1">
          <p v-if="props.ctx.positions.value.length === 0" class="row min-h-control text-description-muted">
            {{ t('page.profile.noPositions') }}
          </p>
          <div v-for="item in props.ctx.positions.value" :key="getPositionRowKey(item)" class="row min-h-control gap-tight">
            <span class="min-w-0 truncate text-sm text-foreground" :title="getPositionName(item)">
              {{ getPositionName(item) }}
            </span>
            <span class="shrink-0 text-caption-muted">{{ getDeptName(item) }}</span>
            <span class="flex-1" />
            <span v-if="isEnabled(item.primaryFlag)" class="row-inline shrink-0 gap-1 text-xs text-primary">
              <Star class="size-3 fill-current" />
              {{ t('page.profile.primaryPosition') }}
            </span>
            <Button
              v-else-if="authStore.hasPerm('sys:user:me:position:primary')"
              type="button"
              variant="ghost"
              size="sm"
              class="-mr-tight h-control-tight shrink-0 px-tight text-xs"
              :disabled="props.ctx.setPrimaryPositionPending.value"
              @click="props.ctx.handleSetPrimaryPosition(item.positionId, item.deptId)"
            >
              {{ t('common.setPrimary') }}
            </Button>
          </div>
        </div>
      </div>
    </div>
  </ProfileSectionCard>
</template>
