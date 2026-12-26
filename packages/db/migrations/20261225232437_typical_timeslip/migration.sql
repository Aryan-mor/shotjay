CREATE TABLE `camera_clocks` (
	`camera` text NOT NULL,
	`difference_ms` integer NOT NULL,
	`source_id` text NOT NULL,
	CONSTRAINT `camera_clocks_pk` PRIMARY KEY(`source_id`, `camera`),
	CONSTRAINT `fk_camera_clocks_source_id_sources_id_fk` FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON DELETE CASCADE
);
