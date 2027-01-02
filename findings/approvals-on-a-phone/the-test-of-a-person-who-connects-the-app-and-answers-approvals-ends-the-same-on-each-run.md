# The test of a person who connects the app and answers approvals ends the same on each run

- waiting 2027-01-02: Seen in the checks of pull request 95, which changes no file of `ios/`: in the job `iphone`, `npm run test:phone` failed once at `VaultUITests/PersonAtThePhone.swift:17` in `testAPersonConnectsTheAppAndAnswersApprovals` with `Failed to get matching snapshots: Timed out while evaluating UI query` after 308 seconds, and the same job of the other run of the workflow on that commit passed. The spec does not hold the requirement yet.
