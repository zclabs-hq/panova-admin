import type { Component } from 'vue'
import { icons } from '@lucide/vue'

/** 动态菜单使用完整图标表，按名称查找时不读取原型属性 */
export const menuIcons = new Map<string, Component>(Object.entries(icons))
