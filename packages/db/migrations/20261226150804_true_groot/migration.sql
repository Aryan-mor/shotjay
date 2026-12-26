CREATE TABLE `user_marks` (
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`mark_group` text NOT NULL,
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`source` text NOT NULL,
	`start_ms` integer NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT `fk_user_marks_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `moments` ADD `is_favorite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `moments` ADD `is_hidden` integer DEFAULT false NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_labels` (
	`label_group` text NOT NULL,
	`moment_id` text NOT NULL,
	`source` text NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT `labels_pk` PRIMARY KEY(`moment_id`, `label_group`, `source`),
	CONSTRAINT `fk_labels_moment_id_moments_id_fk` FOREIGN KEY (`moment_id`) REFERENCES `moments`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
-- Every label from before was made by the search model on this computer.
INSERT INTO `__new_labels`(`label_group`, `moment_id`, `source`, `value`) SELECT `label_group`, `moment_id`, 'local', `value` FROM `labels`;--> statement-breakpoint
DROP TABLE `labels`;--> statement-breakpoint
ALTER TABLE `__new_labels` RENAME TO `labels`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `user_marks_place` ON `user_marks` (`file_id`,`start_ms`,`end_ms`,`mark_group`,`source`);