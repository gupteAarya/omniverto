# Deploy Omniverto on Vercel

1. Sign in to [Vercel](https://vercel.com/new) with GitHub and import `gupteAarya/omniverto`. If it isn't listed, grant Vercel access to this repository in the GitHub integration.
2. Select the **Vite** preset and keep the repository root as the project root. Use the following settings.

   | Setting | Value |
   | --- | --- |
   | Production branch | `main` |
   | Node.js | 22.x |
   | Install command | `npm ci` |
   | Build command | `npm run build` |
   | Output directory | `dist` |

3. Click **Deploy**. Copy the stable production domain from the project dashboard. If you're adding a custom domain, connect it first.
4. Under **Settings → Environment Variables**, add `VITE_SITE_URL` for **Production**. Enter the full HTTPS address, for example `https://your-project.vercel.app`. Use your actual domain. Leave `VITE_PLANNER_URL` unset for local planning.
5. Save, then open **Deployments** and **Redeploy** the production build from source. Vite reads the address at build time. This sets the extension's website button, canonical links and sitemap. If you change domains later, repeat this step.

## Check before sharing

- In a private window, open the production address and search for Resize image. Reload `/tools/resize-image/` directly and export a sample image. Keep the generated tool pages intact. A catch-all rewrite to the home page can hide them.
- Open `/sitemap.xml` and check that its URLs use the production domain.
- Download `/omniverto-chrome.zip` from the new build. [Load the extension](../README.md#chrome-extension) and check that its website button opens your production site. Existing unpacked installs need the new files and a reload.
- Visit `/smart-upload-demo.html` in Chrome to check Smart Upload using the sample files.

Vercel can automatically publish future pushes to the production branch. See [Vercel deployments](https://vercel.com/docs/deployments) for preview and production settings.
