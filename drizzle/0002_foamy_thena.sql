ALTER TABLE `products` ADD `gtin` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `mpn` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `icecat_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `photo_backup` text DEFAULT '[]' NOT NULL;