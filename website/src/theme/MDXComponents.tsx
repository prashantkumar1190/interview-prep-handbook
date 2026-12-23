import MDXComponents from '@theme-original/MDXComponents';
import TabItem from '@theme/TabItem';
import LangTabs from '@site/src/components/LangTabs';

// Registered globally: .md files (CommonMark) can't contain import statements.
export default {...MDXComponents, LangTabs, TabItem};
