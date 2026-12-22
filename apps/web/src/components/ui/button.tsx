import type { ComponentProps } from "react";
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "outline" | "ghost" }) {
  return (
    <button
      type={type}
      data-slot="button"
      className={"btn " + variant + " " + className}
      {...props}
    />
  );
}
