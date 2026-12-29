<!-- slop-card
course: theoretical-foundations-of-machine-learning
kind: explanation
model: Demo model
-->

# VC dimension of intervals on the real line

## Asked

> What is the VC dimension of intervals on R and why?

## Answered

It is **2**.

- Any two points can be shattered: an interval can cover none, either one, or both.
- No three points $a < b < c$ can: the labelling $(+,-,+)$ is impossible, since an interval containing $a$ and $c$ also contains $b$.
