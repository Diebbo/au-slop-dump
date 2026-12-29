<!-- slop-card
course: algorithms-and-data-structures
kind: explanation
model: Demo model
-->

# Why building a heap is O(n) and not O(n log n)

## Asked

> Explain why bottom-up heap construction is linear. Show the sum.

## Answered

Most nodes sit near the bottom of the tree and barely move.

A heap with $n$ elements has at most $\lceil n/2^{h+1} \rceil$ nodes of height $h$, and sifting one of them down costs $O(h)$. The total is

\[
\sum_{h=0}^{\lfloor \log n \rfloor} \frac{n}{2^{h+1}} \cdot O(h) = O\left(n \sum_{h=0}^{\infty} \frac{h}{2^h}\right) = O(n)
\]

because $\sum_{h \ge 0} h/2^h = 2$.

**Compare with inserting one by one:** there most elements start at the bottom and may climb all the way up, which gives $O(n \log n)$.
