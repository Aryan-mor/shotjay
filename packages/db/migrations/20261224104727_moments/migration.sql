CREATE TABLE `frames` (
	`at_ms` integer NOT NULL,
	`moment_id` text NOT NULL,
	CONSTRAINT `frames_pk` PRIMARY KEY(`moment_id`, `at_ms`),
	CONSTRAINT `fk_frames_moment_id_moments_id_fk` FOREIGN KEY (`moment_id`) REFERENCES `moments`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `moments` (
	`best_end_ms` integer,
	`best_start_ms` integer,
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`flicker` real,
	`id` text PRIMARY KEY,
	`light` real,
	`loudness` real,
	`picture_set` text NOT NULL,
	`quality` real,
	`shake` real,
	`sharpness` real,
	`start_ms` integer NOT NULL,
	CONSTRAINT `fk_moments_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `files` ADD `copy_of` text REFERENCES files(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `jobs` ADD `took_ms` integer;--> statement-breakpoint
ALTER TABLE `sources` ADD `is_started` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `files_copy_of` ON `files` (`copy_of`);--> statement-breakpoint
CREATE INDEX `moments_file` ON `moments` (`file_id`,`start_ms`);