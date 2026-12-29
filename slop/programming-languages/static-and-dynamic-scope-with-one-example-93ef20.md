<!-- slop-card
course: programming-languages
kind: notes
model: Demo model
-->

# Static and dynamic scope with one example

## Asked

> Whats the difference between static and dynamic scoping? Use a tiny Scala example.

## Answered

```scala
val x = 1
def f() = x
def g() = { val x = 2; f() }
g()
```

- **Static scope** (Scala, Java): `f` sees the `x` that surrounds its *definition*, so the result is `1`.
- **Dynamic scope**: `f` sees the most recent `x` on the *call stack*, so the result would be `2`.
