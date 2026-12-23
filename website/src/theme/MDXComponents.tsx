import MDXComponents from '@theme-original/MDXComponents';
import TabItem from '@theme/TabItem';
import LangTabs from '@site/src/components/LangTabs';
import TableScroll from '@site/src/components/TableScroll';

// Registered globally: .md files (CommonMark) can't contain import statements.
export default {...MDXComponents, LangTabs, TabItem, table: TableScroll};
