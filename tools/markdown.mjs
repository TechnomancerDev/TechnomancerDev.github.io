// The small part of Markdown the site uses: headings, paragraphs, lists,
// quotes, images, links, emphasis and code.

export function escape(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function inline(text) {
  const code = [];
  return escape(text)
    .replace(/`([^`]+)`/g, (_, body) => '\u0000' + (code.push('<code>' + body + '</code>') - 1) + '\u0000')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => '<a href="' + href + '">' + label + '</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => code[i]);
}

export function markdown(source, { image } = {}) {
  const blocks = [];
  let fence = null;
  for (const line of source.trim().split('\n')) {
    if (/^```/.test(line)) {
      if (fence) {
        blocks.push({ code: fence.join('\n') });
        fence = null;
      } else fence = [];
    } else if (fence) fence.push(line);
    else if (!line.trim()) blocks.push(null);
    else if (blocks.length && blocks[blocks.length - 1] && blocks[blocks.length - 1].lines && !/^#{2,3} /.test(line) && !/^#{2,3} /.test(blocks[blocks.length - 1].lines[0])) {
      blocks[blocks.length - 1].lines.push(line);
    } else blocks.push({ lines: [line] });
  }
  if (fence) blocks.push({ code: fence.join('\n') });

  return blocks.filter(Boolean).map((block) => {
    if (block.code !== undefined) return '<pre><code>' + escape(block.code) + '</code></pre>';
    const first = block.lines[0];
    const picture = block.lines.length === 1 && first.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (picture && image) return image(picture[2], picture[1]);
    if (first.startsWith('### ')) return '<h3>' + inline(first.slice(4)) + '</h3>';
    if (first.startsWith('## ')) return '<h2>' + inline(first.slice(3)) + '</h2>';
    if (block.lines.every((line) => /^[-*] /.test(line))) {
      return '<ul>' + block.lines.map((line) => '<li>' + inline(line.slice(2)) + '</li>').join('') + '</ul>';
    }
    if (first.startsWith('> ')) return '<blockquote><p>' + inline(block.lines.map((line) => line.replace(/^> ?/, '')).join(' ')) + '</p></blockquote>';
    return '<p>' + inline(block.lines.join(' ')) + '</p>';
  }).join('\n');
}
