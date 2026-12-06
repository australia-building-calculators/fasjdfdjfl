# Financial-year update process

Before publishing a new Australian financial year, review and test the values in one controlled change.

1. **ATO resident income tax and offsets:** verify resident brackets, tax-free threshold, LITO and standard work-related deduction eligibility and limits from current ATO sources.
2. **Medicare:** check the levy rate, low-income reduction thresholds, family thresholds, SAPTO and exemptions. Keep simplified single-person assumptions clearly labelled where family tests are not implemented.
3. **MLS:** verify single/family thresholds, dependent-child increments, tier rates, included threshold-test items and the amount on which the surcharge is calculated.
4. **HELP and study loans:** verify marginal repayment thresholds, rates and repayment-income add-backs. Keep withholding estimates distinct from final repayment liability.
5. **Superannuation:** check the guarantee rate, maximum contribution base, concessional contribution caps and any salary-package assumptions used by this site.
6. **Family Tax Benefit:** check Part A and B maximum/base rates, income tests, child age/study tests, care scale, supplement amounts and any new balancing/eligibility rules against Services Australia and the DSS Family Assistance Guide.
7. **Employment:** check Fair Work annual leave, shiftworker criteria, leave loading guidance, redundancy scale, exclusions, small-business rules and notice periods.
8. **CGT:** check discounts, losses, exemptions, commencement dates and transition provisions. Keep any future-rule limitation prominent until the calculator actually implements the new method.
9. **Content and metadata:** update the relevant rates page, calculator assumptions, worked examples, FAQs, source links, visible last-updated date and sitemap lastmod through the source-control commit.
10. **Regression tests:** add tests at every bracket/threshold boundary and compare representative outputs with official examples before deployment.

Do not change a rate based only on a search snippet. Record the source URL, publication/update date, effective date and calculation example in the project change notes.
