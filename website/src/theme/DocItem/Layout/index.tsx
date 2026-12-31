import React, {type ReactNode} from 'react';
import Layout from '@theme-original/DocItem/Layout';
import type LayoutType from '@theme/DocItem/Layout';
import type {WrapperProps} from '@docusaurus/types';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import DocItemContent from '@theme/DocItem/Content';
import DocItemFooter from '@theme/DocItem/Footer';

type Props = WrapperProps<typeof LayoutType>;

// Problem docs (frontmatter `difficulty`) are a full-width Workbench: no TOC column, breadcrumbs or paginator.
export default function LayoutWrapper(props: Props): ReactNode {
  const {frontMatter} = useDoc();
  if (!(frontMatter as {difficulty?: unknown}).difficulty) return <Layout {...props} />;
  return (
    <article>
      <DocItemContent>{props.children}</DocItemContent>
      {/* its .row needs the gutter the full-width container no longer has */}
      <div className="padding-horiz--md"><DocItemFooter /></div>
    </article>
  );
}
