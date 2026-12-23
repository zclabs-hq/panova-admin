<script setup lang="ts">
import type { MonitorHealthPart, MonitorHealthStatus, MonitorInstanceResult, MonitorRedisResult } from '@panova/framework/service/api'
import type { Component } from 'vue'
import type { MonitorRingTone } from '../shared'
import { Activity, Database, HardDrive, Plug, Radio, Server, ShieldCheck, Zap } from '@lucide/vue'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { calculateUsagePercent, formatCount, formatPercent, getInstanceSeverity, ratioToPercent, toMetric } from '../shared'
import MonitorRing from './MonitorRing.vue'

// 组件健康与启动以来的累计计数
defineOptions({ name: 'MonitorHealthStrip' })

const props = defineProps<{
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
  /** 各实例共用的 Redis */
  redis: MonitorRedisResult
}>()

const { t, te } = useI18n()

/** 各组件的图标 */
const PART_ICONS: Readonly<Record<string, Component>> = Object.freeze({
  db: Database,
  redis: Zap,
  diskSpace: HardDrive,
  livenessState: Activity,
  readinessState: Plug,
  ping: Radio,
  ssl: ShieldCheck,
})

/** 归入应用状态的组件，其余都算依赖服务 */
const APPLICATION_PARTS: ReadonlySet<string> = new Set(['livenessState', 'readinessState', 'ping'])

/** 正常时不显示的组件：ping 能响应就算正常，ssl 在未配置证书时没有检查对象 */
const QUIET_PARTS: ReadonlySet<string> = new Set(['ping', 'ssl'])

/** 组件格子的列宽：放得下就一行排开，窄屏自动换行，避免说明文字被截断 */
const TILE_COLUMNS = 'repeat(auto-fit, minmax(min(100%, 8rem), 1fr))'

/** 组件的展示顺序，未列出的组件排在后面 */
const PART_ORDER: readonly string[] = Object.freeze([
  'db',
  'redis',
  'diskSpace',
  'livenessState',
  'readinessState',
])

/**
 * 按组件显示排序权重，未知组件排最后
 * @param name 组件名
 */
function rankOf(name: string) {
  const index = PART_ORDER.indexOf(name)

  return index === -1
    ? PART_ORDER.length
    : index
}

/**
 * 判断组件是否异常
 * @param status 组件健康状态
 */
function isDown(status: MonitorHealthStatus) {
  return status === 'DOWN' || status === 'OUT_OF_SERVICE'
}

/**
 * 圆环颜色：异常标红，状态未知时置灰
 * @param status 组件健康状态
 */
function getRingTone(status: MonitorHealthStatus): MonitorRingTone {
  if (isDown(status))
    return 'destructive'

  return status === 'UP'
    ? 'normal'
    : 'muted'
}

/**
 * 已知组件显示中文名，其余组件显示后端返回的名称
 * @param name 组件名
 */
function getPartLabel(name: string) {
  const key = `page.system.monitor.components.${name}`

  return te(key)
    ? t(key)
    : name
}

/**
 * 组件状态文案；有专属说明的用专属说明，否则显示通用状态
 * @param part 组件状态
 */
function getStatusCaption(part: MonitorHealthPart) {
  const key = `page.system.monitor.partCaptions.${part.name}.${part.status}`

  return te(key)
    ? t(key)
    : t(`page.system.monitor.status.${part.status}`)
}

/**
 * 组件正常时的占比和数据，没有数值的组件显示满环
 * @param part 组件状态
 */
function getPartMeasure(part: MonitorHealthPart): { percent: number, caption: string } {
  if (part.name === 'db') {
    return {
      percent: calculateUsagePercent(props.instance.datasource.active, props.instance.datasource.max) ?? 0,
      caption: t('page.system.monitor.partDbUsage', {
        active: formatCount(props.instance.datasource.active),
        max: formatCount(props.instance.datasource.max),
      }),
    }
  }

  if (part.name === 'redis') {
    // 命中率，尚无读取时为空
    const hitRate = ratioToPercent(props.redis.hitRate)

    return {
      percent: hitRate ?? 0,
      caption: hitRate === null
        ? t('page.system.monitor.partRedisEmpty')
        : t('page.system.monitor.partRedisHit', {
            value: formatPercent(hitRate),
          }),
    }
  }

  if (part.name === 'diskSpace') {
    const free = toMetric(props.instance.disk.free)

    const total = toMetric(props.instance.disk.total)

    const used = free === null || total === null
      ? null
      : calculateUsagePercent(total - free, total)

    return {
      percent: used ?? 0,
      caption: t('page.system.monitor.partDiskUsed', {
        value: formatPercent(used),
      }),
    }
  }

  return {
    percent: 100,
    caption: getStatusCaption(part),
  }
}

/** 按依赖服务和应用状态分组的组件 */
const groups = computed(() => {
  const parts = props.instance.health.components
    .filter(part => !QUIET_PARTS.has(part.name) || part.status !== 'UP')
    .toSorted((left, right) => rankOf(left.name) - rankOf(right.name))
    .map((part) => {
      const down = isDown(part.status)

      const measure = getPartMeasure(part)

      return {
        name: part.name,
        status: part.status,
        down,
        icon: PART_ICONS[part.name] ?? Server,
        label: getPartLabel(part.name),
        percent: down ? 100 : measure.percent,
        caption: part.status === 'UP'
          ? measure.caption
          : getStatusCaption(part),
        tone: getRingTone(part.status),
      }
    })

  return [
    {
      key: 'dependency',
      title: t('page.system.monitor.groupDependency'),
      parts: parts.filter(part => !APPLICATION_PARTS.has(part.name)),
    },
    {
      key: 'application',
      title: t('page.system.monitor.groupApplication'),
      parts: parts.filter(part => APPLICATION_PARTS.has(part.name)),
    },
  ]
    .filter(group => group.parts.length > 0)
    .map((group) => {
      const healthy = group.parts.filter(part => part.status === 'UP').length

      return {
        ...group,
        healthy: healthy === group.parts.length,
        count: t('page.system.monitor.healthCount', { ok: healthy, total: group.parts.length }),
      }
    })
})

/** 累计计数；累计值只增不减，实例异常时才着色，否则重启前的旧错误会一直标红 */
const counters = computed(() => {
  const highlighted = getInstanceSeverity(props.instance) === 'bad'

  /**
   * 计数的着色
   * @param value 计数
   * @param toneClass 需要着色时的样式类
   */
  function toneOf(value: number | null, toneClass: string) {
    return highlighted && (value ?? 0) > 0
      ? toneClass
      : ''
  }

  return [
    {
      key: 'errors',
      label: t('page.system.monitor.logErrors'),
      value: formatCount(props.instance.logEvents.errors),
      toneClass: toneOf(toMetric(props.instance.logEvents.errors), 'text-destructive'),
    },
    {
      key: 'warns',
      label: t('page.system.monitor.logWarns'),
      value: formatCount(props.instance.logEvents.warns),
      toneClass: toneOf(toMetric(props.instance.logEvents.warns), 'text-warning'),
    },
    {
      key: 'serverErrors',
      label: t('page.system.monitor.serverErrors'),
      value: formatCount(props.instance.http.errorCount),
      toneClass: toneOf(toMetric(props.instance.http.errorCount), 'text-destructive'),
    },
  ]
})
</script>

<template>
  <section class="min-w-0 border-t pt-base" :aria-label="t('page.system.monitor.health')">
    <div class="grid grid-cols-1 gap-base @3xl:grid-cols-[3fr_2fr] @5xl:grid-cols-[3fr_2fr_auto]">
      <div
        v-for="(group, index) in groups"
        :key="group.key"
        :class="cn('col min-w-0 gap-tight', index > 0 && '@3xl:border-l @3xl:border-border @3xl:pl-base')"
      >
        <div class="row-between gap-tight">
          <h2 class="text-title-compact">
            {{ group.title }}
          </h2>
          <span class="text-xs font-medium whitespace-nowrap" :class="group.healthy ? 'text-success' : 'text-destructive'">
            {{ group.count }}
          </span>
        </div>
        <div class="grid gap-tight" :style="{ gridTemplateColumns: TILE_COLUMNS }">
          <div
            v-for="part in group.parts"
            :key="part.name"
            :class="cn('row min-w-0 gap-tight rounded-md py-1', part.down && 'bg-destructive-subtle')"
          >
            <MonitorRing class="size-9" :percent="part.percent" :tone="part.tone">
              <component :is="part.icon" class="size-4" :class="part.down ? 'text-destructive' : 'text-muted-foreground'" aria-hidden="true" />
            </MonitorRing>
            <span class="col min-w-0">
              <span class="text-sm font-medium wrap-anywhere" :class="part.down ? 'text-destructive' : 'text-foreground'">
                {{ part.label }}
              </span>
              <span class="text-xs wrap-anywhere" :class="part.down ? 'text-destructive' : 'text-muted-foreground'" :title="part.caption">
                {{ part.caption }}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div class="col-span-full col min-w-0 gap-tight @5xl:col-span-1 @5xl:border-l @5xl:border-border @5xl:pl-base">
        <h2 class="text-title-compact">
          {{ t('page.system.monitor.sinceStart') }}
        </h2>
        <div class="grid flex-1 grid-cols-3 gap-base">
          <div v-for="counter in counters" :key="counter.key" class="col min-w-0 justify-center">
            <span class="text-caption-muted">{{ counter.label }}</span>
            <strong :class="cn('text-lg font-bold', counter.toneClass)">{{ counter.value }}</strong>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
