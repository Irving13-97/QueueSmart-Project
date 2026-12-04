# QueueSmart backend coverage

On December 4, 2026, all 102 backend tests passed across seven test files. Overall line coverage increased from 72.72% to 83.27%. All four overall coverage metrics exceeded 80%.

| Metric | Before (96 tests) | After (102 tests) |
| --- | ---: | ---: |
| Statements | 72.93% | 83.30% (474/569) |
| Branches | 74.54% | 81.21% (268/330) |
| Functions | 76.34% | 86.02% (80/93) |
| Lines | 72.72% | 83.27% (458/550) |

The new tests check access to all four reporting endpoints, trace served, departed, and waiting customers through the reports, verify a known 12-minute wait, and check that CSV exports preserve names containing commas and quotation marks. A separate database test reopens a temporary SQLite file and confirms that running the seed script again preserves an edited service duration and keeps exactly three services.

To reproduce, run `npm ci` and `npm run coverage` from the backend directory. The measured run used Node 24.22.3 and the project's existing Vitest coverage configuration. The database migration scripts remain uncovered.
