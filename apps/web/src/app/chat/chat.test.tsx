import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CartPanel } from "../../components/cart-panel";
import type { Review } from "@twiggy/contracts/chat";
it("escapes catalog text, distinguishes both confirmation stages and shows the full preview", () => {
  const review: Review = {
    turn: "turn",
    cart: {
      eta: 20,
      budget: 4000,
      version: 1,
      restaurant: { name: "Cafe", id: "R001" },
      subtotal: 2200,
      items: [
        {
          id: "D0001",
          name: "<script>place()</script>",
          price: 220,
          allergens: ["egg"],
          quantity: 10,
          eta: 20,
          vegType: "EGG",
          rating: 4,
          jainFriendly: false,
          spiceLevel: 2,
          prepMinutes: 12,
        },
      ],
    },
    address: { line1: "Home", city: "Pune", latitude: 18, longitude: 73 },
    expiresAt: "2026-12-22T14:00:00Z",
    requiresAdditionalConfirmation: true,
  };
  const html = () =>
    renderToStaticMarkup(
      <CartPanel cart={review.cart} order={null} review={review} busy={false} send={() => {}} />,
    );
  expect(html()).toContain("Acknowledge");
  expect(html()).not.toContain("Place order");
  expect(html()).not.toContain("<script>");
  expect(html()).toContain("&lt;script&gt;");
  expect(html()).toContain("Home, Pune");
  expect(html()).toContain("₹2200");
  review.requiresAdditionalConfirmation = false;
  expect(html()).toContain("Place order");
});
