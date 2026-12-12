export type TextSize = number

declare module 'claude-code' {
  interface PluginState {
    yosemite: { textSize: TextSize; isTextSizeHidden: boolean }
  }
}
