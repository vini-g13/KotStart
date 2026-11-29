-- 20260624100000 seeded August values marked "approximatieve waarden voor staging". They were too low
-- (Aug 2024: 126.08, official 132.94), so renewals came out ~5% too high.
-- Official Statbel gezondheidsindex, base 2013 = 100: August 2024 = 132.94.
-- Values from 2025 on come from sync-health-index (Statbel API) and are correct.
-- The pre-2024 approximations are removed: no index means the app keeps the base rent instead of a wrong one.
-- shortcut: add official August values for older base years here when a room needs them.

update public.health_index set value = 132.94 where year = 2024 and month = 8;
delete from public.health_index where year < 2024;
