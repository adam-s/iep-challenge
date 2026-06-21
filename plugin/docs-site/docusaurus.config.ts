import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Platform Docs',
  tagline: 'Plugin, module, extension, and access-control architecture',
  url: 'https://docs.local',
  baseUrl: '/',
  organizationName: 'local',
  projectName: 'platform-docs',
  onBrokenLinks: 'throw',
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },
  themes: ['@docusaurus/theme-mermaid'],
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          showLastUpdateAuthor: false,
          showLastUpdateTime: true,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],
  themeConfig: {
    navbar: {
      title: 'Platform Docs',
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docs',
          position: 'left',
          label: 'Docs',
        },
        {
          to: '/getting-started/generated-index',
          label: 'Getting started',
          position: 'left',
        },
        {
          to: '/architecture/generated-index',
          label: 'Architecture',
          position: 'left',
        },
        {
          to: '/framework/generated-index',
          label: 'Framework',
          position: 'left',
        },
        {
          to: '/plugins/generated-index',
          label: 'Plugins',
          position: 'left',
        },
        {
          to: '/reference/generated-index',
          label: 'Reference',
          position: 'left',
        },
      ],
    },
    docs: {
      sidebar: {
        hideable: true,
      },
    },
    prism: {
      additionalLanguages: ['bash', 'diff', 'json', 'typescript', 'yaml'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
