# Product contract
One first-time owner, one fictional repair and one local summary. Select the repair, enter four decimal amounts, reconcile the charges, choose questions, then save and retrieve after refresh. The fully entered sample is 4800 + 10800 + 800 = 16400 cents. A zero fee yields 15600 and an 800-cent shortfall. Both versions block saving a mismatch and keep entered values for correction.

## Persistence
The only key is autoclarity.demoEstimate.v1. Version, repair ID, parts/labor/fee/quoted cents and unique approved question IDs form the seven-field record. Read validates all fields and the sum before rendering. Save replaces one entry; Clear removes just that key. Missing, corrupt, obsolete and unavailable storage have separate empty or recovery behavior. Amounts allow seven whole digits and two decimal places. Explicit zero is accepted. Nothing is submitted to a server.

## Interface
A supports nonlinear edits. B retains fields while changing visible sections and moves focus to the active heading. Preview can show incomplete work; Save sends the reader to the first invalid section. Both link to the same saved estimate. Product claims are limited to explanation and arithmetic. Catalog sources describe components, not a condition of a customer's vehicle.
