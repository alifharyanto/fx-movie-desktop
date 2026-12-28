export interface DesktopDeviceInfo {
  platform: string;
  arch: string;
  osVersion: string;
  hostname: string;
  totalMemoryGb: number;
  cpuModel: string;
  electronVersion: string;
  chromeVersion: string;
}

export interface FxDesktopBridge {
  isElectron: boolean;
  openExternal: (url: string) => Promise<boolean>;
  setFullScreen: (enabled: boolean) => Promise<boolean>;
  getFullScreen: () => Promise<boolean>;
  getDeviceInfo: () => Promise<DesktopDeviceInfo>;
  clearCache: () => Promise<boolean>;
  onFullScreenChanged: (callback: (isFs: boolean) => void) => () => void;
}

declare global {
  interface Window {
    fxDesktop?: FxDesktopBridge;
  }
  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          partition?: string;
          allowpopups?: boolean | string;
        },
        HTMLElement
      >;
    }
  }
}

export {};
