# Git workflow: two branches, two hosts

This repo deploys from two branches:

| Branch | Deploys to | What it holds |
|---|---|---|
| `main` | Vercel (auto-deploys on every push) | The app |
| `cloudflare-workers` | Cloudflare Workers | `main` **plus** the Cloudflare setup on top |

The Cloudflare-only additions on `cloudflare-workers` are `wrangler.jsonc`, `open-next.config.ts`, `.dev.vars.example`, `docs/deployment-cloudflare.md`, the `cf:*` scripts and the `@opennextjs/cloudflare` / `wrangler` packages in `package.json`, plus small edits to `.gitignore`, `eslint.config.mjs`, `tsconfig.json`, `src/lib/supabase/env.ts`, `.env.example` and `README.md`.

This page covers the two situations that come up most:

1. [`git push` is rejected with "fetch first"](#1-git-push-rejected-fetch-first)
2. [Bringing new work from `main` into `cloudflare-workers`](#2-merge-main-into-cloudflare-workers)

---

## 1. `git push` rejected: "fetch first"

### What you see

```
! [rejected]        main -> main (fetch first)
error: failed to push some refs to 'https://github.com/…/starstudent.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally.
```

### Why it happens

GitHub has commits your computer doesn't, usually because you pushed from another machine (for example the MacBook) or committed on github.com. Git refuses to push because that would throw those commits away.

### Fix

1. See what's different (optional, but worth a look):

   ```powershell
   git fetch origin
   ```

   ```powershell
   git status -sb
   ```

   `[ahead 1, behind 2]` means you have 1 commit GitHub doesn't, and GitHub has 2 you don't.

2. Replay your local commits on top of GitHub's:

   ```powershell
   git pull --rebase
   ```

3. Quick check that nothing broke:

   ```powershell
   npm run typecheck
   ```

4. Push:

   ```powershell
   git push
   ```

### If the rebase stops with a conflict

Git lists the conflicting files. For each one:

1. Open the file, find the `<<<<<<<` / `=======` / `>>>>>>>` markers, keep the right code, and delete the markers.
2. Mark it as fixed:

   ```powershell
   git add <file>
   ```

3. Carry on:

   ```powershell
   git rebase --continue
   ```

To give up and get back to where you started:

```powershell
git rebase --abort
```

### Notes

- Rebasing gives your local commits new IDs (for example `0407ece` became `e36147c`). The content stays the same. This is safe because those commits hadn't been pushed yet.
- Don't use `git push --force` to get past this error. It deletes the commits on GitHub that you don't have.
- **Vercel:** after a push, a new deployment can take a minute or two to appear. If it says the deployment was **blocked**, check that the commit's author email matches your Vercel/GitHub account:

  ```powershell
  git config user.email
  ```

  To redeploy by hand, use Vercel → **Deployments** → **Create Deployment** → `main`, or push an empty commit:

  ```powershell
  git commit --allow-empty -m "Trigger Vercel deployment"
  ```

---

## 2. Merge `main` into `cloudflare-workers`

Do this whenever `main` gets new work you want on Cloudflare too.

### Steps

1. Get the latest from GitHub:

   ```powershell
   git fetch origin
   ```

2. Switch to the Cloudflare branch. The first time, Git creates the local branch from `origin/cloudflare-workers` for you:

   ```powershell
   git switch cloudflare-workers
   ```

3. Make sure your local copy is up to date:

   ```powershell
   git pull
   ```

4. Bring in `main`:

   ```powershell
   git merge origin/main
   ```

   If an editor opens for the merge message, save and close it.

5. Install any new packages and check the Cloudflare build:

   ```powershell
   npm install
   ```

   ```powershell
   npm run cf:build
   ```

6. Push. Cloudflare deploys from here:

   ```powershell
   git push
   ```

7. Go back to `main` for everyday work:

   ```powershell
   git switch main
   ```

### If the merge stops with a conflict

Same idea as a rebase conflict: fix the markers, then `git add <file>`. When every file is fixed, finish with:

```powershell
git commit
```

To cancel the merge and put the branch back how it was before step 4:

```powershell
git merge --abort
```

**`package-lock.json` conflict.** This is likely when `main` adds or upgrades a package. Don't hand-edit it. Keep the Cloudflare branch's copy and let npm rebuild it:

```powershell
git checkout --ours package-lock.json
```

```powershell
npm install
```

```powershell
git add package-lock.json
```

**`package.json` conflict.** Keep **both** sides: the `cf:*` scripts and the `@opennextjs/cloudflare` / `wrangler` packages from `cloudflare-workers`, plus whatever `main` added. When both sides changed a version (for example `next`), keep the higher one.

### Rules

- **Only merge `main` → `cloudflare-workers`. Never the other way.** Merging back would put `wrangler`, OpenNext and the Cloudflare files into `main` and the Vercel build.
- **Merge, don't rebase,** on `cloudflare-workers`. It's already pushed and deployed, so rebasing would mean force-pushing.
- **Make app changes on `main` first,** then merge them across. Commit only Cloudflare-specific changes directly on `cloudflare-workers`.
- **Watch the Next.js version.** `cloudflare-workers` is on a newer patch (`next` 16.4.6) than `main` (16.4.3). Upgrading Next on `main` will conflict in `package.json`; keep the higher version.
