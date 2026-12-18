import type { App } from 'vue';

export interface PluginMatomoOptions {
  host?: string;
  siteId?: string;
  environment?: string;
  enabled?: boolean;
  debug?: boolean;
  [key: string]: unknown;
}

export declare const MATOMO_CATEGORIES: Readonly<{
  LAYERS: '[Explorer]Couches';
  TOOLS: '[Explorer]Outils';
}>;

export class PluginMatomo {
  options: PluginMatomoOptions;
  active: boolean;
  debug: boolean;
  constructor(options: PluginMatomoOptions);
  isActive(): boolean;
  isAnalyticsOptedOut(options?: { cookie?: string }): boolean;
  initAnalytics(): Promise<void>;
  trackEvent(
    category: string,
    action: string,
    name?: string,
    value?: number,
    dimensions?: Record<string, string>
  ): void;
  install(app: App): void;
}

export function createMatomo(options: PluginMatomoOptions): PluginMatomo;
export function useMatomo(): PluginMatomo | undefined;
