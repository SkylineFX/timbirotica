ALTER TABLE `orders` ADD `confirmation_sent_at` integer;--> statement-breakpoint
-- Orders placed before this column existed had their confirmation sent when
-- they were placed (or not, with no record): count them as sent, so the admin
-- order page doesn't warn about every old order. Orders the old code places
-- between this migration and the deploy stay NULL and show the warning.
UPDATE `orders` SET `confirmation_sent_at` = `created_at` WHERE `confirmation_sent_at` IS NULL;
