# Repository Guidelines

## Project Structure

omniverto is a React and TypeScript app built with Vite. The web app and Chrome extension share a browser-local processing engine.

- Keep implementation code in `src/`, grouped by tool or feature.
- Keep Playwright tests in `tests/`. Generate fixtures locally.
- Keep the extension manifest and service worker in `public/`. Vite copies OCR assets automatically.

Register new tools in `src/tools.ts`, implement them in `src/engine.ts` or a dedicated module, and document limits in `README.md`.

## Development and Verification

Use Node.js 22.12+ and run these commands from the repository root.

- `npm ci` installs locked dependencies.
- `npm run build` checks types and builds `dist/`.
- `npm test` exercises the built app in Google Chrome.

- `git status --short` lists changed and untracked files.
- `git diff --cached` shows the staged changes that will enter the commit.
- `git diff --cached --check` flags whitespace errors and leftover conflict markers in staged changes.



## Coding Style and Naming

Use two spaces for Markdown list nesting. Choose descriptive, lowercase, hyphenated names for documentation files, such as `file-limits.md`. Preserve conventional names such as `README.md` and `AGENTS.md`.

Run `npx prettier --write src tests`. Use PascalCase for components and camelCase for functions.

## Testing

Add tests alongside each behavior change. Name tests after the behavior and expected result, such as `rejects_empty_input`. Include a regression test for each bug fix. Set `FFMPEG` to an installed executable to include silent video testing.

For extension tests, install the Chromium build with `npx playwright install chromium --no-shell`. Validate the PDF/A fixture from the expansion suite with `verapdf --format text -f 2b path/to/archive.pdf`.

Before a release, verify the [published resize tool](https://omniverto.vercel.app/tools/resize-image/) can export a sample image, confirm the sitemap uses the production domain, and check that the [extension](README.md#chrome-extension) opens the official website. Check Smart Upload on the [practice form](https://omniverto.vercel.app/smart-upload-demo.html).

## Commits and Pull Requests

Use short, imperative subjects such as `Add CSV input validation`. Keep each commit focused on one change.

In pull requests, explain the problem, summarize the change, and list the checks you ran and their results. Link related issues and include screenshots for visible UI changes.
