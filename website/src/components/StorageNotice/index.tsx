import React from 'react';
import Link from '@docusaurus/Link';

export default function StorageNotice() {
  return (
    <div className="alert alert--warning" role="status">
      Progress can't be saved in this browser (storage is blocked or unavailable). You can still read everything
      in <Link to="/">Learn</Link>.
    </div>
  );
}
