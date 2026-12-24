CREATE TABLE `files` (
	`camera` text,
	`captured_at` integer,
	`chosen_profile` text,
	`detected_profile` text,
	`duration_ms` integer,
	`fingerprint` text,
	`folder` text NOT NULL,
	`frame_rate` text,
	`has_sound` integer,
	`height` integer,
	`id` text PRIMARY KEY,
	`is_missing` integer NOT NULL,
	`kind` text NOT NULL,
	`modified_at` integer NOT NULL,
	`name` text NOT NULL,
	`pixel_format` text,
	`size` integer NOT NULL,
	`source_id` text NOT NULL,
	`video_codec` text,
	`width` integer,
	CONSTRAINT `fk_files_source_id_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`crashes` integer NOT NULL,
	`error` text,
	`file_id` text NOT NULL,
	`state` text NOT NULL,
	`step` text NOT NULL,
	`step_version` integer NOT NULL,
	CONSTRAINT `jobs_pk` PRIMARY KEY(`file_id`, `step`),
	CONSTRAINT `fk_jobs_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `library` (
	`id` integer PRIMARY KEY,
	`is_paused` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `folder_colors` (
	`folder` text NOT NULL,
	`profile` text NOT NULL,
	`source_id` text NOT NULL,
	CONSTRAINT `folder_colors_pk` PRIMARY KEY(`source_id`, `folder`),
	CONSTRAINT `fk_folder_colors_source_id_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `sources` (
	`created_at` integer NOT NULL,
	`id` text PRIMARY KEY,
	`is_offline` integer NOT NULL,
	`path` text NOT NULL UNIQUE,
	`scanned_at` integer,
	`skipped_files` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `files_place` ON `files` (`source_id`,`folder`,`name`);--> statement-breakpoint
CREATE INDEX `files_fingerprint` ON `files` (`fingerprint`);--> statement-breakpoint
CREATE INDEX `jobs_next` ON `jobs` (`state`,`crashes`);