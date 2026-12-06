# Aussie Calculator

A static Australian calculator website built with HTML, CSS and vanilla JavaScript. The project keeps the existing nine calculator URLs and uses Netlify to generate production canonicals, Open Graph URLs, `sitemap.xml` and `robots.txt` from the deployed site URL.

## Deploy with Netlify

1. Upload the **contents** of this project to the root of a Git repository. `netlify.toml`, `package.json` and `build.mjs` must be at the repository root.
2. In Netlify, choose **Add new project → Import an existing project**, connect the repository and deploy.
3. Netlify reads the build command and publish folder from `netlify.toml`. The command runs regression tests, creates `dist/`, and validates metadata, structured data, internal links and the sitemap before publishing.
4. Netlify provides the deployed `URL` environment variable. The build fails if a valid site URL is unavailable; it does not silently publish localhost or a placeholder canonical.
5. After connecting a custom domain, redeploy and check the canonical URLs, Open Graph URLs, sitemap and robots file on that domain.

Do not publish the source folder with Netlify's manual drag-and-drop flow. Use the Git-connected build so tests and URL generation run before publishing.

## Local setup and preview

Node.js 20 or later is recommended.

```sh
npm test
URL=https://your-preview-name.netlify.app npm run build
URL=https://your-preview-name.netlify.app npm run verify-build
npx serve dist
```

On Windows PowerShell, set the URL first:

```powershell
$env:URL = "https://your-preview-name.netlify.app"
npm test
npm run build
npm run verify-build
npx serve dist
```

`npm run build` writes the generated site to `dist/`. Do not commit or manually edit `dist/`; Netlify recreates it on each deployment. The sitemap uses the latest Git commit date for each source page when Git history is available. For ZIP-based local builds without Git history, existing sitemap `lastmod` values are retained rather than inventing dates.

## Contact form and email notifications

The contact page uses Netlify Forms. After the first successful deploy:

1. Open the site in Netlify and confirm that form detection is enabled under **Forms**.
2. Submit a real test message from the live contact page.
3. Confirm that the submission appears in the Netlify Forms dashboard.
4. Add an email notification under the form's notification settings if you want submissions delivered to an inbox.

The repository's `site.config.json` intentionally leaves `contactEmail` and `siteUrl` blank. Netlify supplies the production URL at build time. Add a real contact email only when you have one you want to publish; do not use a placeholder address.

## Testing and verification

- `npm test` runs calculator unit and regression tests.
- `npm run build` generates production HTML metadata, sitemap and robots directives.
- `npm run verify-build` validates the generated page count, calculator routes, unique metadata, canonical and Open Graph URLs, image file, JSON-LD, visible FAQ alignment, internal links, sitemap and custom 404 page.
- `npm run browser-smoke` (optional, local only) launches Chromium to check all public routes at 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels, exercise calculator submit buttons, and check for horizontal overflow and selected accessibility regressions. Set `CHROMIUM_PATH` if the browser binary is not named `chromium`. Netlify's default build does not run this browser test because its build image is not guaranteed to include Chromium.
- Netlify's configured build command runs all three in sequence. A failed test or verification step stops the deployment.

## Privacy

Calculator logic runs in the visitor's browser. The current source does not include analytics or advertising scripts, and financial input values should not be added to analytics events or third-party monitoring. Review any future integrations before enabling them.

## After deployment

- Verify the production property in Google Search Console and submit `/sitemap.xml`.
- Inspect indexing, selected canonicals, sitemap processing and crawl errors.
- Check `https://your-domain/robots.txt` and `https://your-domain/sitemap.xml` after each domain change.
- Test the contact form and email notifications in Netlify.
- Test all calculators at common and boundary values on desktop and mobile.
- Run Lighthouse and check field Core Web Vitals after real traffic is available. Build verification does not substitute for browser-based or field testing.
- Check state-wide public holiday loading against the relevant official state or territory calendar. Regional, part-day and one-off holidays may need manual entry.
- Review relevant ATO, Services Australia and Fair Work rules before each financial-year update. See `docs/financial-year-update-checklist.md`.
- See `docs/production-qa-checklist.md` for the full release and live-site checklist.

## Important calculation limitations

Some calculators provide simplified estimates and do not cover every tax, employment or family-benefit circumstance. In particular, check each calculator's assumptions and source links. The Family Tax Benefit Part A estimate is a simplified guide and is not a determination by Services Australia. The PAYG tool is an annualised estimate, not an official payroll withholding calculation. The Medicare and MLS estimates do not model every exemption or family circumstance. No result should be presented as an official assessment.

## Version 2: generated pages

`npm run generate` rebuilds the home page, salary after-tax pages, pay tables, working-days page, the four new calculators, guides, search index and `sitemap.xml`. Do not hand-edit those files; edit `scripts/generate-pages.mjs`, `content/` or the engines, run the command and commit the result. The other calculator pages are still edited by hand.

Yearly update: tax rates in `assets/js/tax-engine.js` and `extras-engine.js`; figures written as text in `content/articles.mjs`, `scripts/generate-pages.mjs` and the calculator pages; holidays in `content/holidays-2027.mjs`; `UPDATED` in `scripts/layout.mjs`.

The build now adds a content version to CSS and JavaScript links. The page counts above ("nine calculators") describe version 1; there are now thirteen.

## Google Search Console

Easiest: add the site as a Domain property and verify with the DNS record. If you use a URL-prefix property with the "HTML tag" method, copy only the `content` value of the tag into `googleSiteVerification` in `site.config.json`, redeploy, then press Verify. The tag is added to every page. Then submit `https://aussiecalculator.netlify.app/sitemap.xml`.
