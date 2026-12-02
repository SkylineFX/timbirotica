ALTER TABLE `order_items` ADD `product_name` text;--> statement-breakpoint
ALTER TABLE `order_items` ADD `product_sku` text;--> statement-breakpoint
ALTER TABLE `order_items` ADD `product_image` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `vat_rate` integer DEFAULT 21 NOT NULL;--> statement-breakpoint
-- Added by hand: drizzle-kit doesn't know triggers. Each order line keeps the
-- name, SKU and first photo its product had when the order was placed. The
-- database copies them as the line is saved, in the same transaction, so every
-- order gets them, also from code that doesn't know these columns (a Worker
-- deployed before this file ran, or one rolled back). A line saved with its own
-- name is left as it is. A broken photo list leaves the photo empty instead of
-- refusing the order.
CREATE TRIGGER `order_items_snapshot` AFTER INSERT ON `order_items`
WHEN NEW.`product_name` IS NULL
BEGIN
  UPDATE `order_items`
  SET (`product_name`, `product_sku`, `product_image`) = (
    SELECT `name`, `sku`,
      CASE WHEN json_valid(`images`) THEN json_extract(`images`, '$[0]') END
    FROM `products` WHERE `id` = NEW.`product_id`
  )
  WHERE `id` = NEW.`id`;
END;
