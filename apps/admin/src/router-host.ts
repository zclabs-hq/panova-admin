import type { OperationLogDefinition } from '@panova/framework/mechanisms/operation-log'
import type { RecordDefinition } from '@panova/framework/mechanisms/record'
import type { AppNamespace, RouteRecordRaw, RouterHostOptions } from '@panova/framework/router'
import type { Component } from 'vue'
import { MY_MESSAGE_PERMISSION, MY_TASK_PERMISSION, ROUTE_PATH } from '@panova/framework/constants'
import { upperFirst } from 'es-toolkit'

/** 页面入口模块，默认导出页面组件 */
interface ViewPageModule {
  default: Component
}

/** 记录页声明模块，默认导出记录页配置 */
interface RecordPageModule {
  default: RecordDefinition
}

/** 操作日志声明模块，默认导出操作日志配置 */
interface OperationLogPageModule {
  default: OperationLogDefinition<unknown>
}

/** 扫描宿主视图目录下的所有页面入口 */
const viewModules = import.meta.glob<ViewPageModule>('@/views/**/index.vue')

/** 扫描宿主视图目录下的所有记录页声明 */
const recordModules = import.meta.glob<RecordPageModule>('@/views/**/record.ts')

/** 扫描宿主视图目录下的所有操作日志声明 */
const operationLogModules = import.meta.glob<OperationLogPageModule>('@/views/**/operation-log.ts')

/**
 * 站内路径换成后台布局下的子路由路径，后台前缀由布局路由提供
 *
 * @param path 不带后台前缀的站内路径，如 `/profile`
 * @returns 去掉开头斜杠的相对路径
 */
function toRelativePath(path: string): string {
  return path.replace(/^\//, '')
}

/**
 * 创建某个后台下的个人中心路由
 *
 * @param namespace 个人中心所属的后台
 * @returns 带分区路由名和元信息的个人中心路由
 */
function createProfileRoute(namespace: AppNamespace): RouteRecordRaw {
  return {
    path: toRelativePath(ROUTE_PATH.PROFILE),
    name: `${upperFirst(namespace.key)}Profile`,
    component: () => import('@/views/(shared)/profile/index.vue'),
    meta: { title: 'nav.profile', icon: 'UserCog', namespace: namespace.key },
  }
}

/**
 * 创建某个后台下的系统设置路由
 *
 * @param namespace 系统设置所属的后台
 * @returns 带分区路由名和元信息的系统设置路由
 */
function createSettingRoute(namespace: AppNamespace): RouteRecordRaw {
  return {
    path: toRelativePath(ROUTE_PATH.SETTING),
    name: `${upperFirst(namespace.key)}Setting`,
    component: namespace.key === 'platform'
      ? () => import('@/views/(platform)/setting/index.vue')
      : () => import('@/views/(workspace)/setting/index.vue'),
    meta: { title: 'nav.setting', icon: 'Settings', namespace: namespace.key },
  }
}

/**
 * 创建某个后台下的“我的消息”路由；不经过菜单配置，进入时检查个人中心下的“我的消息”权限
 *
 * @param namespace 页面所属的后台
 * @returns 带分区路由名和元信息的我的消息路由
 */
function createMessageRoute(namespace: AppNamespace): RouteRecordRaw {
  return {
    path: toRelativePath(ROUTE_PATH.MY_MESSAGE),
    name: `${upperFirst(namespace.key)}Message`,
    component: () => import('@/views/(shared)/message/index.vue'),
    meta: {
      title: 'nav.message',
      icon: 'Bell',
      namespace: namespace.key,
      permission: MY_MESSAGE_PERMISSION,
    },
  }
}

/**
 * 为当前工作区注册“我的任务”路由，访问时校验 MY_TASK_PERMISSION
 *
 * @param namespace 页面所属的后台
 * @returns 路由配置
 */
function createTaskRoute(namespace: AppNamespace): RouteRecordRaw {
  return {
    path: toRelativePath(ROUTE_PATH.MY_TASK),
    name: `${upperFirst(namespace.key)}Task`,
    component: () => import('@/views/(shared)/task/index.vue'),
    meta: {
      title: 'task.myTasks',
      icon: 'ListTodo',
      namespace: namespace.key,
      permission: MY_TASK_PERMISSION,
    },
  }
}

/**
 * 各工作区共用的个人中心、系统设置、我的消息和我的任务路由
 *
 * @param namespace 当前后台分区
 * @returns 静态页列表
 */
function createStaticPages(namespace: AppNamespace): RouteRecordRaw[] {
  return [
    createProfileRoute(namespace),
    createSettingRoute(namespace),
    createMessageRoute(namespace),
    createTaskRoute(namespace),
  ]
}

/**
 * 把宿主应用的布局、页面和模块加载函数交给路由框架
 *
 * @returns 宿主路由配置对象
 */
export function createRouterHost(): RouterHostOptions {
  return {
    layouts: {
      platform: () => import('@/layouts/platform/index.vue'),
      workspace: () => import('@/layouts/workspace/index.vue'),
    },
    authPages: {
      login: () => import('@/views/auth/login/Login.vue'),
      oauthCallback: () => import('@/views/auth/login/OAuthCallback.vue'),
    },
    errorPages: {
      forbidden: () => import('@/views/(errors)/403/Error403.vue'),
      serviceUnavailable: () => import('@/views/(errors)/503/Error503.vue'),
      notFound: () => import('@/views/(errors)/404/Error404.vue'),
    },
    viewModules,
    recordModules,
    operationLogModules,
    createStaticPages,
  }
}
