# FootballIQ data model

```mermaid
erDiagram
 AUTH_USERS o|--o| PLAYERS : identifies
 SEASONS ||--o{ TOURNAMENTS : contains
 SEASONS ||--o{ MATCHES : schedules
 TOURNAMENTS o|--o{ MATCHES : groups
 MATCHES ||--o{ APPEARANCES : records
 PLAYERS ||--o{ APPEARANCES : participates
 APPEARANCES o|--o| MATCHES : earns_MOTM
 MATCHES ||--o{ AVAILABILITY : requests
 PLAYERS ||--o{ AVAILABILITY : replies
 SEASONS ||--o{ TRAINING : schedules
 TRAINING ||--o{ ATTENDANCE : records
 PLAYERS ||--o{ ATTENDANCE : attends
```

The DDL in schema.sql is the initial migration. IDs are UUIDs stored as text. players.account is a nullable unique logical link to the verified Supabase user ID. There is no cascading deletion from Auth. The captain is configured independently of the roster. Self-registration creates a pending profile. Only active accounts and the captain can load team records. Archiving preserves appearances. Season archival labels the season and keeps it selectable for history and corrections.

Each tournament belongs to one season. A nullable tournament identifies friendlies. A composite foreign key prevents cross-season assignments. Both scores null mean a fixture. Completed matches have two non-negative scores and a single MOTM. A deferred foreign key from (id, motm) to appearances(match, player) allows transactional replacement of participants. FastAPI checks goal totals before writing and locks edited matches. Each participating player gets one row, including zero-goal appearances. Availability and attendance use unique match/player and session/player pairs respectively. Missing availability means unknown.

Statistics are rebuilt on read from the filtered snapshot. Win percentage is wins divided by completed matches, rounded to an integer. Clean sheets include scoreless draws. Goal difference is goals scored minus conceded. Recent form shows the last five in date order. Tournaments played count distinct competitions with a completed match. Winners are those with place 1. Goals per appearance uses only games played by the individual. Empty denominators display a dash. Chart points use 3/1/0 for W/D/L.

All public tables have RLS enabled and no browser policies. Direct anon and authenticated grants are revoked. FastAPI uses a trusted backend connection. The local SQLite adapter adds accounts and sessions, uses application checks for the deferred PostgreSQL constraints and is disabled unless LOCAL_AUTH=1.

