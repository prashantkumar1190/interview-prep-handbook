import type {ReactNode} from 'react';
import CodeBlock from '@theme-original/CodeBlock';
import type CodeBlockType from '@theme/CodeBlock';
import type {WrapperProps} from '@docusaurus/types';
import {Prism} from 'prism-react-renderer';
import prismIncludeLanguages from '@theme/prism-include-languages';

// The theme registers Prism languages from a client module, which puts Prism (~26 KB gzipped) in the
// bundle of every page. Registering here keeps it with the pages that show code (see the alias in docusaurus.config.ts).
prismIncludeLanguages(Prism);

export default function CodeBlockWrapper(props: WrapperProps<typeof CodeBlockType>): ReactNode {
  return <CodeBlock {...props} />;
}
