import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
test('real post 17', () => {
  const out = renderMarkdown(readFileSync(new URL('../../data/posts/17.md', import.meta.url), 'utf8'));
  assert.ok(out.includes('<h2'));
  assert.doesNotMatch(out, /style=/);
});
