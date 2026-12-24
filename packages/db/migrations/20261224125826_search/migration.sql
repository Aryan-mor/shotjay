CREATE TABLE `labels` (
	`label_group` text NOT NULL,
	`moment_id` text NOT NULL,
	`value` text NOT NULL,
	CONSTRAINT `labels_pk` PRIMARY KEY(`moment_id`, `label_group`),
	CONSTRAINT `fk_labels_moment_id_moments_id_fk` FOREIGN KEY (`moment_id`) REFERENCES `moments`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `frames` ADD `vector` blob;