CREATE TABLE `reel_items` (
	`end_ms` integer NOT NULL,
	`file_id` text NOT NULL,
	`id` text PRIMARY KEY,
	`position` integer NOT NULL,
	`reel_id` text NOT NULL,
	`start_ms` integer NOT NULL,
	CONSTRAINT `fk_reel_items_file_id_files_id_fk` FOREIGN KEY (`file_id`) REFERENCES `files`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_reel_items_reel_id_reels_id_fk` FOREIGN KEY (`reel_id`) REFERENCES `reels`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `reels` (
	`created_at` integer NOT NULL,
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`note` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reel_items_reel` ON `reel_items` (`reel_id`,`position`);