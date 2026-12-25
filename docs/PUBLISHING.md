# Getting work onto GitHub, and the game to Albert

For any AI or person who continues this project. Repository: https://github.com/Dargeron/Claude-Robbie-N-1

## To publish a version
1. Raise `version` in `web/package.json` (and run `npm install --package-lock-only` in `web/`).
2. Rewrite `RELEASE.md`. Its first line must be `# <version> · <title>`; the rest is what Albert reads.
3. `npm test` in `web/`, commit, push to `main`.

GitHub does the rest (`.github/workflows/publish.yml`): tests, builds the Windows zip, makes the tag and the release, and
updates the web page. Then look at the Actions tab, and give Albert the link to the release.
A push to `main` without a new version only tests and updates the web page. A push to another branch only tests.

- Releases: https://github.com/Dargeron/Claude-Robbie-N-1/releases
- Web page: https://dargeron.github.io/Claude-Robbie-N-1/ (once Settings > Pages > Source is "GitHub Actions")

Don't make tags or upload builds by hand, and don't commit builds. No keys or secrets are needed.

## Can this session push?
Check first: `git push --dry-run origin HEAD:refs/heads/access-check`

- **Claude:** a cloud session can only push to repositories that were selected **when it was started**, at
  https://claude.ai/code with the repository picked under the message box. If the check answers "not in this session's
  authorized repository set", this session can't be fixed from inside: ask Albert to start one with the repository
  selected. Pushing branches works there; pushing tags and deleting branches is refused, and nothing here needs either.
- **Other AIs:** connect them to the repository with write access (contents and workflows).
- **No access at all?** Make a bundle: `git bundle create robbie-handover.bundle origin/main..HEAD <branch>`. If it is
  under 25 MB Albert can drop it on https://github.com/Dargeron/Claude-Robbie-N-1/upload/<some-branch-not-main> and the next
  session takes it from there with `git fetch <file> <branch>`.

Never ask Albert to paste a token into a chat, and never write one to a file.
