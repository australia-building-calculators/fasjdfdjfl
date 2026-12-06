# Aussie Calculator — production QA checklist

Run this checklist after a successful Netlify production deployment. Automated build checks do not replace a real-browser or real-service check.

## Netlify deployment

- Confirm the production site URL is the intended primary domain and HTTPS works.
- Confirm the deploy log shows `npm test`, `npm run build` and `npm run verify-build` all completed successfully.
- Open `/sitemap.xml` and `/robots.txt`; confirm every canonical URL uses the production domain and the sitemap contains the 16 indexable pages.
- Open `/404.html` through a deliberately unknown path and confirm the custom 404 page appears.
- In Netlify, enable Form detection, redeploy, and verify that a test contact submission appears in Forms. Add an email notification under the site's form notification settings and send another test submission to verify delivery.
- In Netlify Forms, check that the honeypot field is hidden from ordinary users and that a successful submission reaches `/contact-success.html`.

## Calculators and responsive layouts

Before manual review, run the optional local Chromium smoke test after building: `npm run browser-smoke` (set `CHROMIUM_PATH` if required). It checks ten routes at seven viewport widths, primary calculator form submission, basic document landmarks and labels, reduced-motion behaviour, horizontal overflow, JavaScript exceptions, and sampled text contrast. It is a smoke test, not a full WCAG audit or a substitute for manual assistive-technology testing.

Manually test all nine calculator routes in current Chrome, Firefox and Safari, plus a real iOS/Android browser where available.

Test viewport widths: 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels.

For every calculator, test:

- default values, a typical scenario, zero, exact thresholds and just-below/just-above threshold cases;
- blank required fields, negative values, invalid dates and the highest permitted input;
- changing an input after a result, then resetting the form; stale results must not remain visible;
- copy and print controls, keyboard-only navigation, visible focus, and screen-reader announcements;
- no horizontal page overflow and no obscured result or submit controls on small screens.

Specific checks:

- Salary: gross-to-net and net-to-gross, all six pay frequencies, salary package with super, salary sacrifice and family MLS.
- Income tax and Tax Refund: standard deduction eligibility and actual expenses, HELP and MLS add-backs, no offsets reducing Medicare or HELP.
- PAYG: tax-free threshold on/off, LITO on/off, and compare the estimate with an actual payroll example; this tool is intentionally not the exact ATO withholding-table formula.
- FTB: single/couple, youngest child age, both couple incomes, every shared-care boundary (34, 35, 47, 48, 52, 53, 65 and 66%), multiple children and different care levels per child.
- Annual Leave: ordinary hours, service period, casual status, shiftworker eligibility and award-based loading.
- Business Days: each state/territory, a multi-year range, weekend holidays, regional manual holidays and an unavailable holiday API.
- Redundancy: service bands, small-business exclusion, employee categories, and the extra notice week for eligible employees over 45 with at least two years' service.
- CGT: asset loss, carried-forward losses, discount on/off and the 1 July 2027 transition warning.

## Search and performance

- Verify the production sitemap in Google Search Console and inspect the canonical URL selected by Google for representative pages.
- Run Lighthouse on home, salary, FTB and Business Days pages at mobile and desktop profiles. Review Performance, Accessibility, Best Practices and SEO; don't treat a Lighthouse score as a ranking guarantee. Record the Lighthouse version, run date, URL and device profile with each score.
- After real traffic is available, review field Core Web Vitals in Search Console or PageSpeed Insights. Local audits are lab measurements, not CrUX field data.
- Validate structured data with Schema.org Validator and Google Rich Results Test. FAQ structured data can be valid without receiving a Google rich result.
- Check Search Console for indexing exclusions, duplicate canonical URLs, crawl errors and sitemap processing status.

## Privacy and security

- Confirm calculator values are not being included in analytics events, query strings or third-party requests. This package intentionally has no analytics or advertising tags.
- The Business Days page requests public holiday dates from Nager.Date; its API receives the request metadata/IP address but not salary or family calculator values.
- Check the deployed HTTPS response headers. HSTS is configured. Content Security Policy is deliberately not forced in this build because the existing static pages contain inline structured data and other inline markup; first test a nonce/hash-based policy in report-only mode, then enforce only after browser compatibility checks.
- Review any future dependency addition before merging. This package uses browser-native JavaScript and has no runtime package dependencies.
