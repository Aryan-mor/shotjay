-- The words of `speech` in a uniform form, for the search. Its rowid is the id of the sentence.
CREATE VIRTUAL TABLE `speech_text` USING fts5(text, prefix='2 3');--> statement-breakpoint
CREATE TRIGGER `speech_text_delete` AFTER DELETE ON `speech` BEGIN
	DELETE FROM `speech_text` WHERE rowid = old.id;
END;
