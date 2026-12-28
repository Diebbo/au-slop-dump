# AU Slop Dump

Study material for computer science at Aarhus University, in two separate piles:

- **Material**: notes, exercises and exams made by people, in plain folders per course, like
  [dynamik](https://github.com/cartabinaria/dynamik).
- **AI slop**: what students asked a chatbot and what it answered, ranked by votes on whether it was
  useful or unreadable.

Everything lives in one GitHub repository. There is no database.

| On the site | On GitHub |
|---|---|
| A slop entry | A pull request that adds one Markdown card in `slop/<course>/` |
| Waiting for votes | The pull request is a draft |
| In the ranking | The pull request is ready for review, or merged |
| Useful / Unreadable | A 👍 / 👎 reaction on that pull request |
| Kept in the collection | The pull request is merged |
| Turned down | The pull request is closed, and the entry disappears from the site |
| Noise | The pull request has the `noise` label, and is not shown on the site |
| New material | A pull request that adds files in `materials/<course>/` |

People can vote on the site or directly on GitHub. Signed-in users who have the site open also get up
to five cards to swipe once a day, at a random moment between 9:00 and 21:00. They can turn that off in
the prompt or in settings.

## Try it

Needs Node 22.18 or newer (`nvm use`).

```sh
npm install
npm run demo   # invented entries and a stand-in for GitHub; nothing leaves your computer
```

`npm test` runs the unit tests, `npm run check` the type checker.

## Connect it to a repository

1. Push this project to a **public** repository on github.com.
2. Put its name in [plugin/config.json](plugin/config.json), as `{ "repo": "owner/name" }`. The website
   and the Claude Code plugin both read it.
3. For development, copy `.env.example` to `.env`, set `GITHUB_TOKEN` and run `npm run dev`. Pull requests
   and votes are then real, and made with that token's account.

## Post from Claude Code

```
/plugin marketplace add Diebbo/au-slop-dump
/plugin install slop-dump@au-slop-dump
```

Then, in any session where Claude has answered something about a course:

```
/slop-dump:post
/slop-dump:post cryptology the second answer
```

Claude copies the question and answer into a card, replaces personal details with placeholders and opens
the pull request from your own GitHub account, through a fork if needed. It only runs when you type the
command, and it refuses cards that contain keys, email addresses or home folder paths. It needs the
[GitHub CLI](https://cli.github.com) signed in to github.com (`gh auth login --hostname github.com`) and
does not need the website to be online.

## Put the website online

### Read-only, on GitHub Pages

[A workflow](.github/workflows/pages.yml) publishes a copy with the courses, the material, the ranking and
every entry. It is rebuilt after each push to `main` and after each run of the labelling Action, so new
votes usually show up within half an hour. GitHub Pages cannot sign anyone in, so voting happens on the pull
request and there is no card swiping. Turn it on once under Settings, Pages, Source: GitHub Actions.

`npm run build:pages` makes the same copy in `build-pages`. It needs `GITHUB_TOKEN` to read the entries.

### Complete, on a server

This needs Node. Sign-in and posting go through a
[GitHub App](https://github.com/settings/apps/new), so that people grant access to this repository only:

- Callback URL: `https://your-site/auth/callback`. Webhook: off.
- Repository permissions: read and write for **Contents**, **Issues** and **Pull requests**.
- Turn off "Expire user authorization tokens" under optional features. Otherwise people have to sign in
  again every 8 hours.
- Generate a client secret and a private key, then install the app on the repository.

Fill in `.env` as described in `.env.example`, then run `npm ci && npm run build && npm start` behind a
reverse proxy that handles HTTPS. Merged material shows up after a `git pull` on the server.

## Change the courses

They are in `src/config/degrees.json` and `teachings.json`, in the format of
[cartabinaria/config](https://github.com/cartabinaria/config), taken from the public pages of cs.au.dk in
December 2026. Years 2 and 3 of the bachelor programmes are missing, because those pages do not list them.

To keep material in one repository per course on GitHub Pages like CartaBinaria does, set `MATERIALS_ORG`.

## How the ranking works

Entries are sorted by the lower bound of the 95% Wilson interval of their useful share, so 45 of 50 beats
3 of 3. Until an entry has three votes it stays a draft under "Waiting for votes". Change `votesToRank` in
[plugin/config.json](plugin/config.json) to ask for more. Merged entries are ranked right away. Authors'
reactions to their own entries are not counted.

## Labels and noise

[A GitHub Action](.github/workflows/triage.yml) labels every pull request, also when the website is
offline. It runs when a pull request changes, and about every 15 minutes to pick up votes cast on GitHub.

| Label | Meaning |
|---|---|
| `slop`, `material`, `code` | What the pull request adds. Only slop is drafted and voted on |
| `needs votes`, `useful`, `split`, `unreadable` | Where the vote stands |
| `noise` | Fails a check below, or was flagged by a maintainer |
| `trusted` | Set by a maintainer to skip the checks |

These count as noise:

- a card in the wrong format, with private details, or with a nearly empty answer
- a card whose file differs from the pull request description, or that touches other files
- a copy of an earlier card
- material outside a course folder, or mixed with other changes
- a code change without a description, unless a maintainer made it
- anything beyond 20 pull requests by one person in 24 hours

The Action comments with the reason and takes the label off once the problem is fixed. A `noise` label set
by a person stays until a person removes it. Nothing is closed automatically.

To see what it would do without changing anything:

```sh
GITHUB_TOKEN=$(gh auth token --hostname github.com) node scripts/triage.mjs --dry-run
```

## Licence

AGPL-3.0-or-later, the same as dynamik.
