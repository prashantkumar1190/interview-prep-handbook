import {Children, isValidElement, type ReactNode} from 'react';
import Tabs from '@theme/Tabs';
import {useStorageSlot} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import LANGS from '../../../plugins/remark-code-tabs/langs.json';
import {missingPreferred} from './missingPreferred';
import styles from './styles.module.css';

/** Synced language tabs emitted by remark-code-tabs. One pick applies site-wide. */
export default function LangTabs({children}: {children: ReactNode}): ReactNode {
  const [preferred] = useStorageSlot('docusaurus.tab.lang'); // where Docusaurus Tabs stores the group choice
  const {editUrl} = useDoc().metadata;
  const available = Children.toArray(children)
    .filter(isValidElement)
    .map((c) => (c.props as {value: string}).value);
  const pref = preferred ?? null;
  const label = LANGS.find((l) => l.lang === pref)?.label ?? pref;
  return (
    <>
      <Tabs groupId="lang" queryString>
        {children}
      </Tabs>
      {missingPreferred(available, pref) && editUrl && (
        <p className={styles.missing}>
          Not in {label} yet — <a href={editUrl}>contribute</a>
        </p>
      )}
    </>
  );
}
