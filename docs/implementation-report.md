# Aussie Calculator — implementation update

Prepared from the supplied `Aussie-Calculator-Phase-1-to-7-Updated.zip` source package.

## Changes made in this update

1. Improved small-text contrast in the calculator and content UI. Muted helper text, input prefixes, segmented controls, KPI labels, chart labels, result notes, review metadata and calculator breadcrumbs now use the darker accessible text colour `#526475`.
2. Improved the white-on-teal brand mark by using the darker brand teal `#087361` for its background.
3. Added automated contrast regression tests. The measured foreground/background ratios for the main corrected combinations are 6.11:1 on white, 5.73:1 on the page background, 5.47:1 in segmented controls, and 5.78:1 for the white logo letter on dark teal.
4. Added `npm run browser-smoke`, a dependency-free Chromium smoke test for ten routes at 320, 375, 390, 430, 768, 1024 and 1440 CSS-pixel viewport widths. It checks horizontal overflow, main landmarks, H1 count, form labels, image alt attributes, duplicate IDs, reduced-motion support, calculator submit interactions, JavaScript exceptions and sampled text contrast.
5. Added instructions for the browser smoke test to the README and production QA checklist. The browser test is deliberately not part of Netlify's default build because a Chromium executable is not guaranteed in every Netlify build image.

## Verification completed in this environment

- `npm test`: 55 tests passed, 0 failed.
- `URL=https://aussie-calculator.netlify.app npm run build`: passed.
- `URL=https://aussie-calculator.netlify.app npm run verify-build`: passed; 16 indexable pages and 9 calculator routes were verified.

## Checks that could not be completed here

- Chromium viewport and interaction checks could not run in this environment. Chromium refused both local preview navigation methods with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. This is an execution-environment restriction; it does not show that the site failed a viewport test. Run `npm run browser-smoke` on a computer or CI runner that permits Chromium to open a local HTTP preview.
- Lighthouse scores and Core Web Vitals were not measured. Do not infer a score from the small source bundle or the successful build.
- Safari, Firefox, iOS/Android, keyboard-only and assistive-technology testing still require real devices/browser profiles.
- Netlify Forms notification emails are configured in the Netlify site dashboard, not in this static source package. The contact form markup remains Netlify Forms-compatible, but no notification recipient is configured in the supplied project. Submit a test form in Netlify and add/verify an email notification in its Forms notification settings.
- Google Search Console indexing and canonical reports require access to the verified Search Console property.

## Deployment

No production deployment was made from this workspace. Upload/push the project to the Git repository connected to Netlify and confirm its build log runs `npm test`, `npm run build` and `npm run verify-build` successfully. Then complete the browser, form-notification and Lighthouse checks above before treating the release as fully verified.
