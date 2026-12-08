// Small markdown to HTML converter (port of BlogManager.formatContent).
// Supports headings (h1-h3), paragraphs, ordered/unordered lists, standalone
// images, fenced code, inline code, bold, italic and links. Pure string
// transform: no DOM access. Text is HTML-escaped before inline formatting.

const escapeHtml = (s) => s
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Strip whitespace/control characters browsers ignore inside a URL scheme,
// then refuse script-bearing schemes.
const isUnsafeUrl = (url) =>
  /^(javascript|vbscript|data):/i.test(url.replace(/[\u0000- \u007f-\u009f]/g, ''));

const inline = (raw) => {
  const codes = [];
  let out = escapeHtml(raw).replace(/`([^`]+)`/g, (m, code) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  out = out
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, src) =>
      isUnsafeUrl(src) ? alt : `<img src="${src}" alt="${alt}" loading="lazy" decoding="async">`)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, text, href) => {
      if (isUnsafeUrl(href)) return text;
      const rel = /^https?:\/\//i.test(href) ? ' rel="noopener"' : '';
      return `<a href="${href}"${rel}>${text}</a>`;
    });
  return out.replace(/\u0000(\d+)\u0000/g, (m, i) => codes[Number(i)]);
};

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)]+)\)\s*$/;

const QUOTE = /^>( |$)/;

const isBlockStart = (line) =>
  /^```/.test(line) || QUOTE.test(line) || /^#{1,4} /.test(line) || /^[-*] /.test(line) ||
  /^\d+\. /.test(line) || IMAGE_LINE.test(line);

export function renderMarkdown(md) {
  const lines = String(md ?? '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') { i++; continue; }

    if (/^```/.test(line)) {
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
      i++;
      blocks.push(`<pre tabindex="0"><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    if (QUOTE.test(line)) {
      const quote = [];
      while (i < lines.length && QUOTE.test(lines[i])) {
        quote.push(inline(lines[i].replace(QUOTE, '')));
        i++;
      }
      blocks.push(`<blockquote><p>${quote.join(' ')}</p></blockquote>`);
      continue;
    }

    const heading = line.match(/^(#{1,4}) (.*)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    const image = line.match(IMAGE_LINE);
    if (image && !isUnsafeUrl(image[2])) {
      blocks.push(`<figure class="figure"><img src="${escapeHtml(image[2])}" alt="${escapeHtml(image[1])}" loading="lazy" decoding="async"></figure>`);
      i++;
      continue;
    }

    if (/^[-*] /.test(line) || /^\d+\. /.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const marker = ordered ? /^\d+\. / : /^[-*] /;
      const items = [];
      while (i < lines.length && marker.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(marker, ''))}</li>`);
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      blocks.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const para = [];
    while (i < lines.length && lines[i].trim() !== '' && (para.length === 0 || !isBlockStart(lines[i]))) {
      para.push(inline(lines[i]));
      i++;
    }
    blocks.push(`<p>${para.join('<br>')}</p>`);
  }

  return blocks.join('\n');
}
