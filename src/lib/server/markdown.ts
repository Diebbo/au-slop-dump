import { Marked, type TokenizerAndRendererExtension } from 'marked';
import katex from 'katex';

const escape = (s: string) =>
	s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const tex = (source: string, displayMode: boolean) =>
	katex.renderToString(source.trim(), {
		displayMode,
		throwOnError: false,
		trust: false,
		maxSize: 20,
		maxExpand: 500
	});

// Chatbots emit \( \) and \[ \] as often as $ and $$, so all four are supported.
const blockMath: TokenizerAndRendererExtension = {
	name: 'blockMath',
	level: 'block',
	start: (src) => src.match(/(?:^|\n) {0,3}(?:\$\$|\\\[)/)?.index,
	tokenizer(src) {
		const m =
			/^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/.exec(src) ??
			/^ {0,3}\\\[([\s\S]+?)\\\][ \t]*(?:\n|$)/.exec(src);
		if (m) return { type: 'blockMath', raw: m[0], text: m[1] };
	},
	renderer: (t) => `<div class="math">${tex(t.text, true)}</div>\n`
};

const inlineMath: TokenizerAndRendererExtension = {
	name: 'inlineMath',
	level: 'inline',
	start: (src) => src.match(/\$|\\[([]/)?.index,
	tokenizer(src) {
		const display = /^\$\$([\s\S]+?)\$\$/.exec(src) ?? /^\\\[([\s\S]+?)\\\]/.exec(src);
		// A closing $ followed by a digit is money, not maths: "$5 and $10".
		const m =
			display ??
			/^\\\(([\s\S]+?)\\\)/.exec(src) ??
			/^\$(?![\s$])((?:\\.|[^\\$\n])*?[^\\$\s])\$(?!\d)/.exec(src);
		if (m) return { type: 'inlineMath', raw: m[0], text: m[1], display: !!display };
	},
	renderer: (t) => tex(t.text, t.display)
};

const safeHref = (href: string) => {
	const url = URL.canParse(href) ? new URL(href) : null;
	return url && ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
};

const marked = new Marked({
	gfm: true,
	extensions: [blockMath, inlineMath],
	renderer: {
		// Everything here is written by strangers: raw HTML is shown as text, never interpreted.
		html: ({ text }) => escape(text),
		link({ href, tokens }) {
			const label = this.parser.parseInline(tokens);
			const safe = safeHref(href);
			return safe ? `<a href="${escape(safe)}" rel="nofollow noopener noreferrer">${label}</a>` : label;
		},
		// Remote images would let an author log every reader's IP address, so they become links.
		image({ href, text }) {
			const safe = safeHref(href);
			const label = escape(text || 'image');
			return safe ? `<a href="${escape(safe)}" rel="nofollow noopener noreferrer">${label}</a>` : label;
		}
	}
});

export const renderMarkdown = (source: string) => marked.parse(source, { async: false });
