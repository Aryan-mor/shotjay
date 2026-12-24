CREATE TABLE `speech` (
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`is_confirmed` integer NOT NULL,
	`language` text NOT NULL,
	`start_ms` integer NOT NULL,
	`text` text NOT NULL,
	`words` text NOT NULL,
	CONSTRAINT `fk_speech_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `speech_marks` (
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`is_confirmed` integer NOT NULL,
	`language` text NOT NULL,
	`start_ms` integer NOT NULL,
	`text` text NOT NULL,
	CONSTRAINT `speech_marks_pk` PRIMARY KEY(`file_id`, `start_ms`),
	CONSTRAINT `fk_speech_marks_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `library` ADD `languages` text DEFAULT '["fa","en"]' NOT NULL;--> statement-breakpoint
CREATE INDEX `speech_file` ON `speech` (`file_id`,`start_ms`);