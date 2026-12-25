DROP INDEX `faces_person`;--> statement-breakpoint
CREATE INDEX `faces_person` ON `faces` (`person_id`,`file_id`,`at_ms`,`side`,`score`,`sharpness`,`id`);