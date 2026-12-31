import React from 'react';
import Link from '@docusaurus/Link';
import {NEWER_TAB} from '../../data/store';

export default function StorageNotice({message}: {message?: string}) {
  if (message === NEWER_TAB) return <div className="alert alert--warning" role="status">{NEWER_TAB}</div>;
  return (
    <div className="alert alert--warning" role="status">
      Progress can't be saved in this browser (storage is blocked or unavailable). You can still read everything
      in <Link to="/">Learn</Link>.
    </div>
  );
}
