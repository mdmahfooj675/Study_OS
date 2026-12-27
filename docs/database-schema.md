# STUDY OS — Database Schema

All tables use UUID primary keys, UTC timestamps (`created_at`, `updated_at`), explicit foreign keys, composite indexes on user-scoped queries, and soft deletion (`deleted_at`) on core user-authored records.

## Table Inventory (31 Tables)

### Identity & Preferences
1. `users` — Account credentials (Argon2id hash), academic profile, onboarding status.
2. `user_preferences` — Timezone (`Asia/Kolkata`), theme, daily study target, working hours, career goals, interests, Pomodoro & notification configs.
3. `refresh_tokens` — SHA-256 hashed rotating refresh tokens with CSRF token hash and revocation timestamp.
4. `password_reset_tokens` — SHA-256 hashed single-use password reset tokens.

### Academics
5. `academic_years`
6. `semesters`
7. `subjects`
8. `units`
9. `topics`
10. `revision_schedules`

### Tasks & Time Tracking
11. `tasks`
12. `study_sessions` (with idempotent `client_token` to prevent duplicates)
13. `study_interruptions`

### Technical Growth & Knowledge
14. `skills`
15. `skill_topics`
16. `skill_progress`
17. `coding_problems`
18. `coding_attempts`
19. `projects`
20. `project_milestones`
21. `project_tasks`
22. `notes`
23. `note_tags` (+ `note_tag_links` association)

### Strategy, Calendar, Reviews & AI
24. `goals`
25. `goal_milestones`
26. `calendar_events`
27. `notifications`
28. `daily_reviews`
29. `weekly_reviews`
30. `ai_conversations`
31. `ai_messages`

## Migrations
Run Alembic migrations against PostgreSQL:
```bash
cd backend
alembic upgrade head
```
