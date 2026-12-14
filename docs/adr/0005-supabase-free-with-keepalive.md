# 0005: Supabase free plan with a keep-alive

**Context.** Milestone 2 needs auth, a database, edge functions and EU hosting for one family, at minimal cost. The Supabase free plan pauses projects after a week of inactivity.

**Decision.** Use Supabase on the free plan in an EU region, with a GitHub Action (`keepalive.yml`) that pings the project every 3 days.

**Consequences.** No hosting cost and GDPR-friendly hosting. The keep-alive must be monitored; if the project still pauses, the child app keeps working offline and syncs when it resumes. Upgrading to a paid plan stays an option without code changes.
