-- RTMS (Racehorse Training & Management System) - MySQL 8.0+
-- U4: undo V4

DELETE FROM `system_settings` WHERE `setting_key` IN ('care.time.morning', 'care.time.noon', 'care.time.evening', 'care.time.cleaning');

ALTER TABLE `cost_entries` DROP COLUMN `description`;

ALTER TABLE `supply_requests` DROP COLUMN `requested_at`, DROP COLUMN `decided_at`;

ALTER TABLE `supply_transactions` DROP COLUMN `source_type`, DROP COLUMN `source_id`, DROP COLUMN `note`;

ALTER TABLE `diet_plans` DROP CHECK `ck_diet_plans_1`, DROP COLUMN `created_at`;

ALTER TABLE `care_tasks`
  DROP INDEX `ix_care_tasks_date_status`,
  DROP INDEX `ix_care_tasks_groom_date`,
  DROP COLUMN `due_time`,
  DROP COLUMN `reminded_at`;
