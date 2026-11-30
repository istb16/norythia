import type { ButtonHTMLAttributes } from "react";
import styles from "./ui.module.css";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly variant?: "primary" | "secondary";
};

/** A native button; `type` defaults to "button". */
export function Button({ variant = "primary", type = "button", className, ...rest }: ButtonProps) {
  const classes = [styles.button, styles[variant], className].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...rest} />;
}

/** Class names for a link styled as a button. */
export function buttonClass(variant: "primary" | "secondary" = "primary"): string {
  return [styles.button, styles[variant]].filter(Boolean).join(" ");
}
