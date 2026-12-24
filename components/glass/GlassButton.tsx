"use client";
import { motion, type HTMLMotionProps } from "motion/react";
import clsx from "clsx";
import Link from "next/link";

type Variant = "default" | "primary" | "gold" | "danger";
const vcls: Record<Variant, string> = { default: "", primary: "btn-primary", gold: "btn-gold", danger: "btn-danger" };
const spring = { type: "spring" as const, stiffness: 520, damping: 30, mass: 0.7 };

export function GlassButton({ variant = "default", size, icon, className, children, ...rest }:
  HTMLMotionProps<"button"> & { variant?: Variant; size?: "sm"; icon?: boolean }) {
  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.94, y: 0 }}
      transition={spring}
      className={clsx("btn btn-m", vcls[variant], size === "sm" && "btn-sm", icon && "btn-icon", className)}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

const MLink = motion.create(Link);
export function GlassLink({ href, variant = "default", size, icon, className, children, ...rest }:
  { href: string; variant?: Variant; size?: "sm"; icon?: boolean; className?: string; children: React.ReactNode; title?: string; target?: string }) {
  return (
    <MLink href={href} whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} transition={spring}
      className={clsx("btn btn-m", vcls[variant], size === "sm" && "btn-sm", icon && "btn-icon", className)} {...rest}>
      {children}
    </MLink>
  );
}
