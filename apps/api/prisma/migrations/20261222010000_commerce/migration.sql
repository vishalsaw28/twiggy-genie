ALTER TABLE "Cart" ADD COLUMN "restrictions" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "CartItem" ADD COLUMN "filters" JSONB NOT NULL DEFAULT '{}',
ADD CONSTRAINT "quantity_range" CHECK ("quantity" BETWEEN 1 AND 50);
ALTER TABLE "Order" ADD COLUMN "deliveryAddress" JSONB;
CREATE UNIQUE INDEX "one_active_cart_per_user" ON "Cart" ("userId") WHERE "status" = 'ACTIVE';
CREATE UNIQUE INDEX "one_event_per_status" ON "OrderStatusEvent" ("orderId","status");
ALTER TABLE "Dish" ALTER COLUMN "allergens" SET NOT NULL;
ALTER TABLE "User" ALTER COLUMN "allergens" SET NOT NULL;
