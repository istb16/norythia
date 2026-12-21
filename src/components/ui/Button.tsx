import type { ButtonHTMLAttributes } from "react";
import styles from "./ui.module.css";

export type ButtonVariant = "primary" | "secondary";
/** `large` is for the one action a page asks for most (#18): a start, the step to the test, the next task. */
export type ButtonSize = "normal" | "large";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
};

/** A native button; `type` defaults to "button". */
export function Button({ variant = "primary", size = "normal", type = "button", className, ...rest }: ButtonProps) {
  const classes = [buttonClass(variant, size), className].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...rest} />;
}

/** Class names for a link styled as a button. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "normal"): string {
  return [styles.button, styles[variant], size === "large" ? styles.large : undefined].filter(Boolean).join(" ");
}
