CREATE TABLE `face_marks` (
	`at_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`is_person` integer NOT NULL,
	`person_id` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	CONSTRAINT `face_marks_pk` PRIMARY KEY(`file_id`, `at_ms`, `x`, `y`, `person_id`),
	CONSTRAINT `fk_face_marks_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_face_marks_person_id_people_id_fk` FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `faces` (
	`at_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`height` real NOT NULL,
	`id` text PRIMARY KEY,
	`is_confirmed` integer DEFAULT false NOT NULL,
	`person_id` text,
	`score` real NOT NULL,
	`sharpness` real NOT NULL,
	`side` real NOT NULL,
	`turn` real NOT NULL,
	`vector` blob NOT NULL,
	`width` real NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	CONSTRAINT `fk_faces_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_faces_person_id_people_id_fk` FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE `people` (
	`id` text PRIMARY KEY,
	`is_hidden` integer DEFAULT false NOT NULL,
	`name` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE `library` ADD `faces_off` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `faces_file` ON `faces` (`file_id`,`at_ms`);--> statement-breakpoint
CREATE INDEX `faces_person` ON `faces` (`person_id`);