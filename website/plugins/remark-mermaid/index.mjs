// Prepares Mermaid diagrams before Docusaurus turns them into components:
// - text alternative (WCAG 1.1.1): inserts `accTitle: <nearest heading>` after the declaration
//   unless the author wrote one; Mermaid renders it as the SVG <title>.
// - Mermaid 13 prints <small> literally in labels, so it becomes <i> (still visually secondary).

const textOf = (node) => (node.value ?? '') + (node.children ?? []).map(textOf).join('');
const clean = (s) => s.replace(/[:;#{}]/g, '').replace(/\s+/g, ' ').trim();
// Diagram types that accept accTitle; others (mindmap, …) would fail to parse with it.
const ACC_TITLE_TYPES = /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram|gantt|pie|journey|gitGraph|requirementDiagram|timeline|quadrantChart|C4\w+)\b/;

function withAccTitle(source, title) {
  if (/^\s*accTitle\s*:/m.test(source)) return source;
  const lines = source.split('\n');
  let i = 0;
  if (lines[0]?.trim() === '---') { // YAML config block
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') i++;
    i++;
  }
  while (i < lines.length && (lines[i].trim() === '' || lines[i].trim().startsWith('%%'))) i++;
  if (i >= lines.length || !ACC_TITLE_TYPES.test(lines[i].trim())) return source;
  lines.splice(i + 1, 0, `  accTitle: ${title}`);
  return lines.join('\n');
}

export default function remarkMermaid() {
  return (tree) => {
    let heading = null;
    const walk = (node) => {
      if (node.type === 'heading') heading = clean(textOf(node));
      if (node.type === 'code' && node.lang === 'mermaid') {
        const source = node.value.replace(/<(\/?)small>/g, '<$1i>');
        node.value = withAccTitle(source, heading || 'Diagram');
      }
      (node.children ?? []).forEach(walk);
    };
    walk(tree);
  };
}
