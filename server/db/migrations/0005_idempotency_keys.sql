CREATE TABLE `guest_cart_moves` (
	`token` text PRIMARY KEY NOT NULL,
	`cart_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`cart_id`) REFERENCES `carts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `client_token` text;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_client_token_unique` ON `orders` (`client_token`);