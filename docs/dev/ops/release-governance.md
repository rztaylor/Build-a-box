# Release policy

Build-a-box has not been released. There are no versions, tags or published pages.
It is licensed under MIT, and its pages are opened straight from the folder.

## Today

- Changes merge to `main` through pull requests.
- Each notable change adds a line under Unreleased in `CHANGELOG.md`.
- Before merging, run the checks in `.agents/facts/testing.md`, in Chromium.
- Before a release, run them in Firefox and WebKit too.

## What blocks a change

- A part offered for download that is not a closed solid.
- A part that cannot print without supports.
- A page that sends anything off the computer.
- A change to a join without a matching fit test.

## Still to decide

- How versions are numbered and tagged.
- How the pages are published, if they go to Cloudflare Pages later.

Record each decision in `docs/dev/decisions.md` and in `.agents/facts/release.md`, then update this page.
