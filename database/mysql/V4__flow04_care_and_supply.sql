-- RTMS (Racehorse Training & Management System) - MySQL 8.0+
-- V4: columns needed by Main-flow 04 (Daily Stable Care and Nutrition)
-- Kind: schema (DDL) + data. Do not edit after it has been applied anywhere; add V5 instead.

-- Care tasks: due time for the 60-minute overdue rule (BR-26) and when the overdue reminder was sent.
ALTER TABLE `care_tasks`
  ADD COLUMN `due_time` TIME NULL AFTER `task_date`,
  ADD COLUMN `reminded_at` DATETIME(3) NULL AFTER `created_by`,
  ADD INDEX `ix_care_tasks_date_status` (`task_date`, `status`),
  ADD INDEX `ix_care_tasks_groom_date` (`groom_id`, `task_date`);

-- Diet plans: proposal time and the allowed statuses (BR-25). APPROVED = approved, waiting for valid_from.
ALTER TABLE `diet_plans`
  ADD COLUMN `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `valid_from`,
  ADD CONSTRAINT `ck_diet_plans_1` CHECK (status IN ('PROPOSED','RETURNED','APPROVED','ACTIVE','CLOSED'));

-- Stock movements: the record that caused each movement (care task, supply request, stocktake) and a note.
ALTER TABLE `supply_transactions`
  ADD COLUMN `source_type` VARCHAR(30) NULL AFTER `created_at`,
  ADD COLUMN `source_id` BIGINT NULL AFTER `source_type`,
  ADD COLUMN `note` VARCHAR(200) NULL AFTER `source_id`;

-- Supply requests: when they were made and decided.
ALTER TABLE `supply_requests`
  ADD COLUMN `requested_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `requested_by`,
  ADD COLUMN `decided_at` DATETIME(3) NULL AFTER `decided_by`;

-- Cost entries: a readable line for the owner's cost page and the invoice.
ALTER TABLE `cost_entries`
  ADD COLUMN `description` VARCHAR(200) NULL AFTER `source_id`;

-- Due times of the daily care tasks (HH:mm).
INSERT INTO `system_settings` (`setting_key`, `setting_value`, `description`) VALUES
  ('care.time.morning', '06:00', 'Due time of the morning feeding task'),
  ('care.time.noon', '11:30', 'Due time of the noon feeding task'),
  ('care.time.evening', '17:30', 'Due time of the evening feeding task'),
  ('care.time.cleaning', '08:00', 'Due time of the daily stall cleaning task');
