CREATE TABLE `file_looks` (
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`model` text NOT NULL,
	`people` text NOT NULL,
	`start_ms` integer NOT NULL,
	`words` text NOT NULL,
	CONSTRAINT `file_looks_pk` PRIMARY KEY(`file_id`, `start_ms`, `end_ms`, `model`, `people`),
	CONSTRAINT `fk_file_looks_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `film_plans` (
	`author` text NOT NULL,
	`created_at` integer NOT NULL,
	`film_id` text NOT NULL,
	`plan` text NOT NULL,
	`version` integer NOT NULL,
	CONSTRAINT `film_plans_pk` PRIMARY KEY(`film_id`, `version`),
	CONSTRAINT `fk_film_plans_film_id_films_id_fk` FOREIGN KEY (`film_id`) REFERENCES `films`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `films` (
	`candidates` text NOT NULL,
	`cost` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`draft` integer,
	`exports` text NOT NULL,
	`folders` text NOT NULL,
	`genre` text NOT NULL,
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`notes` text NOT NULL,
	`people` text NOT NULL,
	`problem` text DEFAULT '' NOT NULL,
	`progress` real DEFAULT 0 NOT NULL,
	`seconds` integer NOT NULL,
	`songs` text NOT NULL,
	`state` text NOT NULL,
	`step` text DEFAULT '' NOT NULL,
	`uses_youtube` integer NOT NULL,
	`wish` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `songs` (
	`beats` text NOT NULL,
	`created_at` integer NOT NULL,
	`duration_ms` integer NOT NULL,
	`energy` text NOT NULL,
	`id` text PRIMARY KEY,
	`link` text,
	`origin` text NOT NULL,
	`rises` text NOT NULL,
	`tempo` real NOT NULL,
	`title` text NOT NULL
);
