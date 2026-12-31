import React, {type ReactNode} from 'react';
import Content from '@theme-original/DocItem/Content';
import type ContentType from '@theme/DocItem/Content';
import type {WrapperProps} from '@docusaurus/types';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {useModulePractice} from '@site/src/data/useModulePractice';
import ModuleHeader from '@site/src/components/ModuleHeader';
import ProblemHeader from '@site/src/components/ProblemHeader';
import ExplainIt from '@site/src/components/ExplainIt';

type Props = WrapperProps<typeof ContentType>;

function Practice({moduleId, props}: {moduleId: string; props: Props}) {
  const {frontMatter, metadata} = useDoc();
  const {practice, reload} = useModulePractice(moduleId);
  const minutes = typeof (frontMatter as {minutes?: unknown}).minutes === 'number' ? (frontMatter as {minutes: number}).minutes : undefined;
  return (
    <>
      <ModuleHeader practice={practice} minutes={minutes} editUrl={metadata.editUrl ?? undefined} onChange={reload} />
      <Content {...props} />
      {practice.kind === 'ready' && practice.data && (
        <ExplainIt store={practice.store} moduleId={moduleId} initial={practice.record.notes} />
      )}
    </>
  );
}

// Wraps every handbook page with its practice header and "explain it" box. The header is in the server
// HTML (minutes only) and fills in after load, so the article never re-mounts or shifts.
export default function ContentWrapper(props: Props): ReactNode {
  const {frontMatter} = useDoc();
  const {id, difficulty, patterns} = frontMatter as {id?: unknown; difficulty?: string; patterns?: string[]};
  if (difficulty) return <><ProblemHeader id={typeof id === 'string' ? id : ''} difficulty={difficulty} patterns={patterns ?? []} /><Content {...props} /></>;
  if (typeof id !== 'string') return <Content {...props} />;
  return <Practice moduleId={id} props={props} />;
}
