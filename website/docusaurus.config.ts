import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkCodeTabs from './plugins/remark-code-tabs/index.mjs';

const REPO = 'https://github.com/prashantkumar1190/interview-prep-handbook';

const config: Config = {
  title: 'Prep Handbook',
  tagline: 'Learn the job. Pass the interview.',
  favicon: 'img/favicon.ico',

  future: {v4: true},

  // Permanent home (spec §1): never a custom domain, so on-device progress never strands.
  url: 'https://prashantkumar1190.github.io',
  baseUrl: '/interview-prep-handbook/',
  organizationName: 'prashantkumar1190',
  projectName: 'interview-prep-handbook',
  trailingSlash: true,

  onBrokenLinks: 'throw',
  markdown: {
    format: 'detect', // .md = CommonMark: existing content contains < and { that strict MDX rejects
    mermaid: true,
    hooks: {onBrokenMarkdownLinks: 'throw'},
  },

  i18n: {defaultLocale: 'en', locales: ['en']},

  presets: [
    [
      'classic',
      {
        docs: {
          path: '../content',
          routeBasePath: 'learn',
          remarkPlugins: [remarkCodeTabs],
          editUrl: ({docPath}) => `${REPO}/edit/main/content/${docPath}`,
        },
        blog: false,
        theme: {customCss: './src/css/custom.css'},
      } satisfies Preset.Options,
    ],
  ],

  themes: [
    '@docusaurus/theme-mermaid',
    ['@easyops-cn/docusaurus-search-local', {hashed: true, docsDir: '../content', docsRouteBasePath: 'learn', indexBlog: false}],
  ],

  themeConfig: {
    colorMode: {respectPrefersColorScheme: true},
    navbar: {
      title: 'Prep Handbook',
      logo: {alt: 'Prep Handbook', src: 'img/logo.svg'},
      items: [
        {type: 'docSidebar', sidebarId: 'defaultSidebar', position: 'left', label: 'Learn'},
        {href: REPO, label: 'GitHub', position: 'right'},
      ],
    },
    footer: {
      style: 'dark',
      copyright: `Code MIT · Content CC BY-SA 4.0 · <a href="${REPO}">Contribute on GitHub</a>`,
    },
    mermaid: {theme: {light: 'neutral', dark: 'dark'}, options: {securityLevel: 'strict'}},
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['java', 'bash', 'sql'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
