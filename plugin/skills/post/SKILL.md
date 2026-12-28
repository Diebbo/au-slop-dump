---
name: post
description: Post a question and answer from this session to AU Slop Dump, where Aarhus students vote on whether AI answers are useful or unreadable. Opens a public draft pull request.
argument-hint: "[course] [which answer]"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/post.mjs" *) Edit(//tmp/slop-dump/**)
---

Post one exchange from this conversation to AU Slop Dump. Running this command is the user's go-ahead
to publish it, so do not ask for confirmation again.

What the user typed after the command, possibly nothing: $ARGUMENTS

## 1. Choose the exchange

Use the one the user points to. Otherwise take the most recent question about course material and its
answer. If a follow-up was needed to understand the answer, join the questions in order.

Stop and ask instead of posting if nothing here is about a university course, if the exchange contains
work for an employer or another person's private information, or if it answers a hand-in or exam that
seems to be still open.

## 2. Find the course

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/post.mjs" courses
```

Each line is an id and a name. Pick the matching id. If two fit equally well or none does, ask the user.

## 3. Write the card

Create `/tmp/slop-dump/${CLAUDE_SESSION_ID}.md` with the Write tool, which is already allowed for that folder
and creates it if needed. Do not use a shell command for this. The file has exactly this shape:

```
<!-- slop-card
course: <course id>
kind: <notes | solution | explanation | cheatsheet | exam | other>
model: <the model that answered, for example Claude Opus 5.6>
-->

# <specific title, at most 140 characters>

## Asked

> <the user's question, every line starting with "> ">

## Answered

<the answer>
```

- Copy the question and the answer word for word, mistakes included. People vote on what the AI really
  said, so do not improve, shorten or correct it. Leave out tool calls and progress messages.
- If the real answer is a file you wrote, use the file's contents.
- The one change to make: replace names, email addresses, home folder paths, keys and other personal
  details with placeholders in square brackets, such as `[name]`. GitHub hides anything in angle brackets.
- The title says what the answer covers. It does not praise or judge it.

## 4. Post it

Run this as a command of its own, exactly as written, because only this form is pre-approved:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/post.mjs" /tmp/slop-dump/${CLAUDE_SESSION_ID}.md
```

If it lists problems, fix the card and run it again. If it says the user is not signed in to
github.com, pass on the command it prints and stop.

Reply with the pull request link, the title and the course. Say how many votes it needs to be ranked, and
list anything you replaced with a placeholder.
