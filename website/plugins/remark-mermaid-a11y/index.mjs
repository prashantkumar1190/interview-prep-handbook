// Gives every Mermaid diagram a text alternative (WCAG 1.1.1): inserts `accTitle: <nearest heading> (diagram)`
// after the diagram declaration unless the author already wrote one. Mermaid renders it as the SVG <title>.

const textOf = (node) => (node.value ?? '') + (node.children ?? []).map(textOf).join('');
const clean = (s) => s.replace(/[:;#{}]/g, '').replace(/\s+/g, ' ').trim();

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
  if (i >= lines.length) return source;
  lines.splice(i + 1, 0, `  accTitle: ${title}`);
  return lines.join('\n');
}

export default function remarkMermaidA11y() {
  return (tree) => {
    let heading = null;
    const walk = (node) => {
      if (node.type === 'heading') heading = clean(textOf(node));
      if (node.type === 'code' && node.lang === 'mermaid') {
        node.value = withAccTitle(node.value, heading ? `${heading} (diagram)` : 'Diagram');
      }
      (node.children ?? []).forEach(walk);
    };
    walk(tree);
  };
}
