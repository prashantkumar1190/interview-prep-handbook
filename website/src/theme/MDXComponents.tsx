import MDXComponents from '@theme-original/MDXComponents';
import TabItem from '@theme/TabItem';
import LangTabs from '@site/src/components/LangTabs';
import TableScroll from '@site/src/components/TableScroll';
import PageCard from '@site/src/components/PageCard';
import QuizBlock from '@site/src/components/QuizBlock';
import Hints from '@site/src/components/Hints';
import Workbench from '@site/src/components/Workbench';
import Pane from '@site/src/components/Workbench/Pane';
import ProblemWorkspace from '@site/src/components/ProblemWorkspace';


// Registered globally: .md files (CommonMark) can't contain import statements.
export default {...MDXComponents, LangTabs, TabItem, PageCard, QuizBlock, Hints, Workbench, Pane, ProblemWorkspace, table: TableScroll};
