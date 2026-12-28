import { expect, test } from 'vitest';
import { renderMarkdown as md } from '../src/lib/server/markdown.ts';

test('raw HTML and dangerous links never become markup', () => {
	const out = md(
		[
			'<script>alert(1)</script>',
			'',
			'hi <img src=x onerror=alert(1)> there',
			'',
			'[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](data:text/html,x) [d](/relative)',
			'',
			'![pixel](https://evil.example/p.png)',
			'',
			'[q](https://x.example/"onmouseover="alert(1))',
			'',
			'```"><img src=x>\n<b>code</b>\n```',
			'',
			'$\\href{javascript:alert(1)}{x}$ $\\htmlData{a=b}{x}$ $<img src=x>$'
		].join('\n')
	);
	expect(out).not.toMatch(/<script|<img|<b>/i);
	expect(out).not.toMatch(/href="(?:javascript|data)/i);
	expect(out).not.toMatch(/<[^>]*\sonmouseover=/i);
	expect(out).toContain('href="https://evil.example/p.png"');
});

test('renders every maths delimiter chatbots use', () => {
	for (const s of ['a $x_1$ b', 'a \\(x_1\\) b', '$$\nx_1\n= y\n$$', '\\[\nx_1\n= y\n\\]', 'so\n\\[ x \\]\nend']) {
		expect(md(s), s).toContain('class="katex');
		expect(md(s), s).not.toMatch(/<h1|<em>/);
	}
	expect(md('- item\n\n  $$x$$\n')).toContain('katex-display');
});

test('leaves money and code alone', () => {
	expect(md('from $5 to $10')).not.toContain('katex');
	expect(md('`$x$`')).toContain('<code>$x$</code>');
	expect(md('```\n$$\nx\n$$\n```')).not.toContain('katex');
});

test('broken LaTeX does not throw', () => {
	expect(md('$\\frac{1$ and \\(\\nope\\)')).toBeTypeOf('string');
});
