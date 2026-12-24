import MDXComponents from '@theme-original/MDXComponents';
import TabItem from '@theme/TabItem';
import LangTabs from '@site/src/components/LangTabs';
import TableScroll from '@site/src/components/TableScroll';
import PageCard from '@site/src/components/PageCard';
import QuizBlock from '@site/src/components/QuizBlock';
import Hints from '@site/src/components/Hints';
import Reveal from '@site/src/components/Reveal';

// Task 6 replaces this stub with the code workspace.
const ProblemWorkspace = (_: {id: string}) => null;

// Registered globally: .md files (CommonMark) can't contain import statements.
export default {...MDXComponents, LangTabs, TabItem, PageCard, QuizBlock, Hints, Reveal, ProblemWorkspace, table: TableScroll};
