import { writeCard } from '../plugin/scripts/card.mjs';
import type { FakeGitHub } from './fake-github.ts';

type Entry = [course: string, kind: string, title: string, prompt: string, body: string, up: number, down: number];

// Invented examples, good and bad.
const ENTRIES: Entry[] = [
	[
		'algorithms-and-data-structures',
		'explanation',
		'Why building a heap is O(n) and not O(n log n)',
		'Explain why bottom-up heap construction is linear. Show the sum.',
		'Most nodes sit near the bottom of the tree and barely move.\n\nA heap with $n$ elements has at most $\\lceil n/2^{h+1} \\rceil$ nodes of height $h$, and sifting one of them down costs $O(h)$. The total is\n\n\\[\n\\sum_{h=0}^{\\lfloor \\log n \\rfloor} \\frac{n}{2^{h+1}} \\cdot O(h) = O\\left(n \\sum_{h=0}^{\\infty} \\frac{h}{2^h}\\right) = O(n)\n\\]\n\nbecause $\\sum_{h \\ge 0} h/2^h = 2$.\n\n**Compare with inserting one by one:** there most elements start at the bottom and may climb all the way up, which gives $O(n \\log n)$.',
		10,
		1
	],
	[
		'algorithms-and-data-structures',
		'cheatsheet',
		'Sorting algorithms on one page',
		'Make me a cheat sheet comparing sorting algorithms.',
		'| Algorithm | Worst case | Extra space | Stable |\n|---|---|---|---|\n| Insertion sort | $O(n^2)$ | $O(1)$ | yes |\n| Merge sort | $O(n \\log n)$ | $O(n)$ | yes |\n| Heapsort | $O(n \\log n)$ | $O(1)$ | no |\n| Quicksort | $O(n^2)$ | $O(\\log n)$ | no |\n\nQuicksort is $O(n \\log n)$ in expectation with random pivots.',
		8,
		2
	],
	[
		'computability-and-logic',
		'solution',
		'Halting problem, but it never gets to the point',
		'prove halting problem undecidable',
		"Great question! Let's dive into the fascinating world of computability! 🚀\n\n## 🌟 Introduction\n\nThe halting problem is a cornerstone of computer science. It is not just a problem, it is a journey.\n\n## 🔑 Key takeaways\n\n- ✅ Computers are powerful\n- ✅ But they have limits\n- ✅ Turing was a genius\n\n## 🎯 Conclusion\n\nIn conclusion, the halting problem is undecidable, which underscores its pivotal role. Would you like me to go deeper?",
		1,
		11
	],
	[
		'programming-languages',
		'notes',
		'Static and dynamic scope with one example',
		'Whats the difference between static and dynamic scoping? Use a tiny Scala example.',
		'```scala\nval x = 1\ndef f() = x\ndef g() = { val x = 2; f() }\ng()\n```\n\n- **Static scope** (Scala, Java): `f` sees the `x` that surrounds its *definition*, so the result is `1`.\n- **Dynamic scope**: `f` sees the most recent `x` on the *call stack*, so the result would be `2`.',
		6,
		1
	],
	[
		'cryptology',
		'exam',
		'Practice questions on RSA',
		'Give me 3 exam style questions on textbook RSA with short answers.',
		'1. **Why is textbook RSA not CPA-secure?** Encryption is deterministic: an attacker encrypts both candidate messages and compares.\n2. **Show that it is multiplicatively homomorphic.** \\(m_1^e \\cdot m_2^e \\equiv (m_1 m_2)^e \\pmod n\\).\n3. **What goes wrong if $e = 3$ and $m < n^{1/3}$?** Then $m^3 < n$, no reduction happens, and an ordinary cube root recovers $m$.',
		4,
		3
	],
	[
		'theoretical-foundations-of-machine-learning',
		'explanation',
		'VC dimension of intervals on the real line',
		'What is the VC dimension of intervals on R and why?',
		'It is **2**.\n\n- Any two points can be shattered: an interval can cover none, either one, or both.\n- No three points $a < b < c$ can: the labelling $(+,-,+)$ is impossible, since an interval containing $a$ and $c$ also contains $b$.',
		2,
		0
	],
	[
		'introduction-to-programming',
		'other',
		'It invented a Java method',
		'how do i reverse a string in java in one line',
		'Simply call the built-in method:\n\n```java\nString r = s.reverse();\n```\n\nThis works in all versions of Java.',
		0,
		2
	]
];

export function addDemoEntries(github: FakeGitHub) {
	ENTRIES.forEach(([course, kind, title, prompt, body, up, down], i) => {
		const card = { course, kind, title, prompt, body, model: 'Demo model', sourceUrl: '' };
		const pull = github.addPull({
			title,
			body: writeCard(card),
			state: up > 5 ? 'MERGED' : 'OPEN',
			author: `demo-${i + 1}`,
			createdAt: new Date(Date.now() - (ENTRIES.length - i) * 7_200_000).toISOString(),
			draft: up + down < 3,
			files: {}
		});
		for (let n = 0; n < up + down; n++) {
			github.react(pull.number, `voter-${n}`, n < up ? 'THUMBS_UP' : 'THUMBS_DOWN');
		}
	});
}
