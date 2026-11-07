# OPEN_ITEMS.md: tracked minor items (no new hotfix rounds)

| ID | Item | Status |
|---|---|---|
| OI-001 | The checkout journey E2E cannot run against a production build without a real database. A production build fails closed on the missing Netlify client-IP header and the database rate-limit RPC (observed in `e2e-prod-probe.log`). In production mode the test is skipped with an explicit reason. It must be verified on the staging deployment. | NEEDS STAGING RUN |
| OI-002 | The dev-server E2E hydration and cold-compile race was mitigated in the tests (hydration wait, 30s navigation timeout). No app code was changed. | Mitigated, see the E2E evidence logs |
| OI-003 | The original single UTC failure (`test-e2e-utc-run1-FAILED.log`) had no captured trace. The cause is attributed to the same cold-dev-server race. It was not reproduced by the isolated 20x run, only by fresh-server full-suite runs. | LIKELY |
