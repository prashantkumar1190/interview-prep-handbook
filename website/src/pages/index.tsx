import type {ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import tracks from '../../scripts/tracks.json';
import styles from './index.module.css';

// Placeholder landing page; phase 5 replaces it with role paths and "Today".
export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const list = Object.values(tracks).sort((a, b) => a.position - b.position);
  return (
    <Layout title={siteConfig.title} description={siteConfig.tagline}>
      <main className="container margin-vert--xl">
        <Heading as="h1">{siteConfig.title}</Heading>
        <p className={styles.tagline}>{siteConfig.tagline}</p>
        <ul className={styles.grid}>
          {list.map((t) => (
            <li key={t.code}>
              <Link className={styles.card} to={`/learn${t.home}/`}>
                <strong>{t.label}</strong>
                <span>{t.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </Layout>
  );
}
