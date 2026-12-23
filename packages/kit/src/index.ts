export { getCapability, useCapability } from './capabilities'
export { default as PluginSlot } from './components/PluginSlot.vue'
export {
  getInactivePluginViews,
  getPluginDeclarations,
  getPluginLocaleLoaders,
  getPluginMenus,
  getPluginRoutes,
  getPluginViews,
  installPlugins,
} from './install'
export {
  definePanovaPlugin,
  getActiveInstalledPlugins,
  getInstalledPlugins,
  isPluginActive,
  isPluginInstalled,
} from './plugins'
export { setEnabledBackendPlugins } from './runtime'
export {
  getSlotDefinitions,
  getStructuredSlotDefinitions,
  hasPluginSlotPermission,
} from './slots'
export type {
  InstallPluginsOptions,
  PanovaPlugin,
  PluginCapabilityMap,
  PluginDeclarationLoader,
  PluginDeclarationMap,
  PluginDeclarations,
  PluginHostTypes,
  PluginLocaleLoader,
  PluginMenuDefinition,
  PluginModule,
  PluginRouteDefinition,
  PluginSlotDefinition,
  PluginStructuredSlotMap,
  PluginUiSlotDefinition,
  PluginViewLoader,
  StructuredPluginSlotDefinition,
} from './types'
