import path from 'node:path';
import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkCodeTabs from './plugins/remark-code-tabs/index.mjs';
import remarkMermaid from './plugins/remark-mermaid/index.mjs';
import {accessibleTheme} from './plugins/accessiblePrism.mjs';
import learningData from './plugins/learning-data';
import csp from './plugins/csp'; // listed before the PWA plugin so its precache sees the final HTML
import remarkCards from './plugins/remark-cards';
import remarkProblem from './plugins/remark-problem';

const REPO = 'https://github.com/prashantkumar1190/interview-prep-handbook';

const config: Config = {
  title: 'Prep Handbook',
  tagline: 'Learn the job. Pass the interview.',
  favicon: 'img/favicon.svg',

  future: {v4: true},

  // Permanent home (spec §1): never a custom domain, so on-device progress never strands.
  url: 'https://prashantkumar1190.github.io',
  baseUrl: '/interview-prep-handbook/',
  organizationName: 'prashantkumar1190',
  projectName: 'interview-prep-handbook',
  trailingSlash: true,
  // .learning-data/ is written by the learning-data plugin (practice JSON under /data/)
  staticDirectories: ['static', '.learning-data'],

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
          // must run before Docusaurus turns ```mermaid blocks into components
          // problem restructuring also runs before Docusaurus builds the TOC (so the dropped Starter code isn't listed)
          // and before code tabs (so the solution inside the Workbench's solution pane still gets tabs)
          beforeDefaultRemarkPlugins: [remarkMermaid, remarkProblem],
          // cards first, so code inside answers still becomes language tabs
          remarkPlugins: [remarkCards, remarkCodeTabs],
          // problem pages are reached from /practice and the problem sets, not the sidebar
          async sidebarItemsGenerator({defaultSidebarItemsGenerator, docs, ...args}) {
            const problems = new Set(docs.filter((d) => d.frontMatter.difficulty).map((d) => d.id));
            const strip = (items: any[]): any[] =>
              items.filter((i) => !(i.type === 'doc' && problems.has(i.id)))
                .map((i) => (i.type === 'category' ? {...i, items: strip(i.items)} : i));
            return strip(await defaultSidebarItemsGenerator({docs, ...args}));
          },
          editUrl: ({docPath}) => `${REPO}/edit/main/content/${docPath}`,
        },
        blog: false,
        theme: {customCss: './src/css/custom.css'},
      } satisfies Preset.Options,
    ],
  ],

  plugins: [
    learningData,
    csp,
    // Skip the theme's eager Prism registration client module; src/theme/CodeBlock does it for pages with code.
    (context) => ({
      name: 'lazy-prism',
      configureWebpack: () => ({
        resolve: {alias: {[path.join(context.siteDir, 'node_modules/@docusaurus/theme-classic/lib/prism-include-languages$')]: path.join(context.siteDir, 'src/emptyModule.ts')}},
      }),
    }),
    [
      '@docusaurus/plugin-pwa',
      {
        // offline only once installed (or ?offlineMode=true), so casual readers don't download the whole site
        offlineModeActivationStrategies: ['appInstalled', 'standalone', 'queryString'],
        injectManifestConfig: {
          globPatterns: ['**/*.{html,js,css,json,svg,png,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        pwaHead: [
          {tagName: 'link', rel: 'manifest', href: '/interview-prep-handbook/manifest.json'},
          {tagName: 'meta', name: 'theme-color', content: '#3346d3'},
          {tagName: 'link', rel: 'apple-touch-icon', href: '/interview-prep-handbook/img/icon-192.png'},
        ],
      },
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
        {type: 'custom-todayLink', position: 'left'},
        {type: 'docSidebar', sidebarId: 'defaultSidebar', position: 'left', label: 'Learn'},
        // problem pages are practice, not reading: they light Practice (the problems overview stays under Learn)
        {to: '/practice', label: 'Practice', position: 'left', activeBaseRegex: '/(practice|learn/dsa/problems/(?!overview/))'},
        {to: '/quiz', label: 'Quiz', position: 'left'},
        {to: '/progress', label: 'Progress', position: 'left'},
        {type: 'custom-todayProgress', position: 'right'},
        {href: REPO, label: 'GitHub', position: 'right'},
      ],
    },
    footer: {
      style: 'light',
      copyright: `Code MIT · Content CC BY-SA 4.0 · <a href="${REPO}">Contribute on GitHub</a>`,
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
      options: {
        securityLevel: 'strict',
        // match the page font and keep labels compact instead of Mermaid's 16px trebuchet default
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        themeVariables: {fontSize: '14px'},
        flowchart: {wrappingWidth: 320},
      },
    },
    prism: {
      // token colors raised to WCAG AA against each theme's background
      theme: accessibleTheme(prismThemes.github),
      darkTheme: accessibleTheme(prismThemes.dracula),
      additionalLanguages: ['java', 'bash', 'sql'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
