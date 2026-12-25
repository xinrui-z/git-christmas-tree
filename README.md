# Merry Christmas

Leave a note and get a gift nobody else has. It arrives with a real pull request, and once that's merged the gift hangs on the tree.

**[See the tree](https://xinrui-z.github.io/git-christmas-tree/)**

![The tree with sample gifts](docs/preview.jpg)

Made by [Xinrui](https://xinrui-z.github.io/).

## Hang something

1. Click the present, write a note and add your GitHub username.
2. Press **Submit** and wait for your gift to be wrapped.
3. The present opens, and your gift goes up on the tree.

It's one gift each, and there are no re-rolls. Point at a gift to read its note, or click Santa for a random one.

Prefer to open the pull request yourself? Add `ornaments/<your-username>.json`, with your username in lowercase:

```json
{
  "message": "Next year I write tests"
}
```

Write as much as you like, with no links, @mentions or line breaks. To change your note, open a PR that edits your file. You keep the same gift. To take it down, delete the file. This also works if someone else used your username. Pull requests from forks wait for a maintainer.

## Run your own

**The page**

1. Create an empty public repo on GitHub.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push this code to `main`.

**The worker**, which opens pull requests for people. The free Cloudflare plan is enough.

4. On GitHub, create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Choose **Only select repositories** and pick this repo. Give it **Contents: Read and write** and **Pull requests: Read and write**, and let it expire in January.
5. In `wrangler.toml`, replace `xinrui-z` in both places with your GitHub username.
6. Deploy, then paste the token when the second command asks for it:

   ```bash
   npx wrangler deploy
   ```

   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```

7. In the repo's **Settings → Secrets and variables → Actions → Variables**, add `SUBMIT_URL` with the address that `deploy` printed.
8. Run **Light up the tree** from the Actions tab, then hang something to check that it works.

Never put the token in a file. The pull requests are opened by whoever owns it, so use a separate account if you don't want them under your name.

Leave rebase and squash merging on. Branch rules that require reviews on `main`, or that restrict pushes to `gifts`, will block the bot.

The name on the present is `NAME` in `site/app.js`, with the letters drawn in `FONT` in `site/art.js`.

## How it works

There's no database, only a small worker, GitHub Actions and two branches.

1. The worker (`worker/index.js`) checks that the GitHub account exists, then opens a pull request that adds a note to `ornaments/`.
2. The bot (`scripts/automerge.mjs`) checks the pull request. It never runs code from it.
3. It draws a gift (`site/gift.js`) and saves it to the `gifts` branch (`scripts/gifts.mjs`): the seed, the traits, the name and the PNG. The gift's number is the pull request's number.
4. It merges the pull request and redeploys the page. Only merged notes appear on the tree.

A few things follow from that:

- **No duplicates.** Gifts are pushed one at a time and never forced. If two people arrive together, the second push is refused and the bot picks again with the first gift in view. No two gifts share a seed or a line drawing.
- **Usernames aren't verified.** Anyone can type any username, so commits don't credit the person as an author. To turn a note down, close its pull request.
- **There's a speed limit.** One address gets about five tries a minute. GitHub allows roughly 500 new things an hour per account and each gift uses three, so expect about 160 gifts an hour. After that, people are asked to try again later.
- **Retries are safe.** The worker finds the pull request that's already open. The bot looks for your gift before making one. If a merge fails, the gift waits, and re-running the job finishes it.
- **Pictures are permanent.** The tree shows the stored PNG. The seed redraws the same gift as long as `VERSION` in `site/gift.js` hasn't changed.

If something is wrong with a note, the bot says so on the PR and checks again when it's run again. Notes that match `config/blocklist.txt` get a `needs-review` label and wait for a maintainer to merge them. The bot ignores PRs that only change code.

**Pull requests from forks** don't get write access on GitHub, so the bot can't run on them by itself. Look at the change, then go to **Actions → Hang ornament → Run workflow** and enter the pull request's number.

To stop taking gifts, delete the `SUBMIT_URL` variable and run **Light up the tree** again.

> Before you edit `automerge.yml`: it has write access, so never let it check out or run code from a PR.

## Run it locally

You need Node.js 22.2 or later and Git. There is nothing to install.

```bash
npm run dev
```

This runs the real worker, bot and gift branch on your machine, with a stand-in for GitHub, so you can try the whole thing. Open `http://localhost:5178`, or `http://localhost:5178/?demo=17` for a tree full of samples. Delete `.dev/` to start over.

```bash
npm test
```

## License

MIT
