import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { renderMarkdown } from '../../assets/js/lib/markdown.js';

test('escapes html', () => {
  const out = renderMarkdown('<script>x</script>');
  assert.ok(!out.includes('<script>'));
  assert.ok(out.includes('&lt;script&gt;'));
});
test('no style attributes', () => {
  const out = renderMarkdown('# H\n\ntext **b** *i* `c`\n\n![a](p.png)\n\n- x\n- y\n\n[l](https://e.com)');
  assert.doesNotMatch(out, /style=/);
});
test('fenced code', () => {
  assert.ok(renderMarkdown('```\na<b\n```').includes('<pre tabindex="0"><code>a&lt;b</code></pre>'));
});
test('javascript links dropped', () => {
  const out = renderMarkdown('[x](javascript:alert(1))');
  assert.ok(!out.includes('href="javascript'));
  assert.ok(out.includes('x'));
});
test('figure', () => {
  assert.ok(renderMarkdown('![a](p.png)').includes('<figure class="figure"><img src="p.png" alt="a"'));
});
test('external links get rel', () => {
  assert.ok(renderMarkdown('[x](https://e.com)').includes('<a href="https://e.com" rel="noopener">x</a>'));
  assert.ok(!renderMarkdown('[x](about.html)').includes('rel='));
});
test('lists and headings', () => {
  const out = renderMarkdown('## T\n\n1. a\n2. b\n\n- c');
  assert.ok(out.includes('<h2>T</h2>') && out.includes('<ol><li>a</li><li>b</li></ol>') && out.includes('<ul><li>c</li></ul>'));
});
test('blockquotes', () => {
  assert.ok(renderMarkdown('> a *b*\n> c').includes('<blockquote><p>a <em>b</em> c</p></blockquote>'));
  const out = renderMarkdown(readFileSync(new URL('../../data/posts/5.md', import.meta.url), 'utf8'));
  assert.ok(out.includes('<blockquote>'));
  assert.ok(!out.includes('&gt; '));
});
test('h4 headings', () => {
  assert.ok(renderMarkdown('#### Work Done').includes('<h4>Work Done</h4>'));
});
test('all posts render without leaked markdown', () => {
  const dir = new URL('../../data/posts/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    const out = renderMarkdown(readFileSync(new URL(f, dir), 'utf8'))
      .replace(/<pre[\s\S]*?<\/pre>/g, '').replace(/<code>[\s\S]*?<\/code>/g, '');
    assert.doesNotMatch(out, /<p>#/, f);
    assert.doesNotMatch(out, /(<p>|<br>)&gt; /, f);
  }
});
test('raw html and quotes are neutralised', () => {
  assert.ok(renderMarkdown('<img src=x onerror=y>').includes('&lt;img'));
  const out = renderMarkdown('[x](https://e.com/a"b)');
  assert.ok(out.includes('href="https://e.com/a&quot;b"'));
});
test('real post 17', () => {
  const out = renderMarkdown(readFileSync(new URL('../../data/posts/17.md', import.meta.url), 'utf8'));
  assert.ok(out.includes('<h2'));
  assert.doesNotMatch(out, /style=/);
});
test('no post leaks raw div or img markup', () => {
  const dir = new URL('../../data/posts/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    const out = renderMarkdown(readFileSync(new URL(f, dir), 'utf8'));
    assert.doesNotMatch(out, /&lt;div/, f);
    assert.doesNotMatch(out, /&lt;img/, f);
  }
});
