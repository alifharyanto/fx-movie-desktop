export interface AppInfoConfig {
  appName: string;
  tagline: string;
  description: string;
  developer: string;
  version: string;
  buildNumber: string;
  buildType: string;
  platform: string;
  contactEmail: string;
  websiteUrl?: string;
  license: string;
}

export interface AppInfoRow {
  label: string;
  value: string;
  mono?: boolean;
}

export const APP_INFO: AppInfoConfig = {
  appName: 'FX Movie',
  tagline: 'Streaming film, serial & anime',
  description: 'Pengalaman menonton film, serial, dan anime bergaya bioskop langsung di desktop Windows.',
  developer: 'FX Developer',
  version: '2.0.0',
  buildNumber: 'build.fxmovie.win.28.1226',
  buildType: 'com.fxdeveloper.fxmovie',
  platform: 'Windows (Electron)',
  contactEmail: 'fxdevelopers12@gmail.com',
  websiteUrl: 'fx-developer.vercel.app',
  license: 'fx-developer.com/license',
};

export function getAppInformationRows(lang: 'id' | 'en' = 'id'): AppInfoRow[] {
  return lang === 'en'
    ? [
        { label: 'App Name', value: APP_INFO.appName },
        { label: 'Developer', value: APP_INFO.developer },
        { label: 'Version', value: APP_INFO.version, mono: true },
        { label: 'Build Number', value: APP_INFO.buildNumber, mono: true },
        { label: 'App ID', value: APP_INFO.buildType, mono: true },
        { label: 'Platform', value: APP_INFO.platform },
        { label: 'Contact', value: APP_INFO.contactEmail, mono: true },
        ...(APP_INFO.websiteUrl ? [{ label: 'Website', value: APP_INFO.websiteUrl }] : []),
        { label: 'License', value: APP_INFO.license },
      ]
    : [
        { label: 'Nama Aplikasi', value: APP_INFO.appName },
        { label: 'Pengembang', value: APP_INFO.developer },
        { label: 'Versi Aplikasi', value: APP_INFO.version, mono: true },
        { label: 'Build Number', value: APP_INFO.buildNumber, mono: true },
        { label: 'ID Aplikasi', value: APP_INFO.buildType, mono: true },
        { label: 'Platform', value: APP_INFO.platform },
        { label: 'Kontak', value: APP_INFO.contactEmail, mono: true },
        ...(APP_INFO.websiteUrl ? [{ label: 'Website', value: APP_INFO.websiteUrl }] : []),
        { label: 'Lisensi', value: APP_INFO.license },
      ];
}
