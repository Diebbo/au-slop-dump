<!-- slop-card
course: cryptology
kind: exam
model: Demo model
-->

# Practice questions on RSA

## Asked

> Give me 3 exam style questions on textbook RSA with short answers.

## Answered

1. **Why is textbook RSA not CPA-secure?** Encryption is deterministic: an attacker encrypts both candidate messages and compares.
2. **Show that it is multiplicatively homomorphic.** \(m_1^e \cdot m_2^e \equiv (m_1 m_2)^e \pmod n\).
3. **What goes wrong if $e = 3$ and $m < n^{1/3}$?** Then $m^3 < n$, no reduction happens, and an ordinary cube root recovers $m$.
