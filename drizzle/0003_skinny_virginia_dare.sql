ALTER TABLE `products` ADD `photo_message` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `photo_revision` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `photo_checked_at` text DEFAULT '' NOT NULL;