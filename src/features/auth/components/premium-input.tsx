"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { LucideIcon } from "lucide-react";
import { ComponentProps, useState } from "react";

type PremiumInputProps = ComponentProps<typeof Input> & {
  icon: LucideIcon;
  trailing?: React.ReactNode;
};

export function PremiumInput({
  className,
  icon: Icon,
  trailing,
  onFocus,
  onBlur,
  onPointerEnter,
  onPointerLeave,
  ...props
}: PremiumInputProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const isPassword = props.type === "password";

  return (
    <motion.div
      animate={
        isPassword
          ? { y: 0, boxShadow: "none" }
          : {
              y: focused ? -2 : hovered ? -1 : 0,
              boxShadow: focused
                ? "0 24px 54px rgba(36, 140, 103, 0.16)"
                : hovered
                  ? "0 18px 38px rgba(36, 140, 103, 0.1)"
                  : "0 10px 24px rgba(16, 24, 40, 0.05)",
            }
      }
      transition={{ type: "spring", stiffness: 250, damping: 24 }}
      className="group relative isolate rounded-[1.2rem]"
    >
      {!isPassword ? (
        <>
          <motion.div
            className="pointer-events-none absolute inset-0 rounded-[1.2rem]"
            animate={{
              opacity: focused ? 1 : hovered ? 0.86 : 0.42,
              boxShadow: focused
                ? "inset 0 0 0 1px rgba(94, 198, 146, 0.9)"
                : hovered
                  ? "inset 0 0 0 1px rgba(94, 198, 146, 0.55)"
                  : "inset 0 0 0 1px rgba(255,255,255,0.6)",
            }}
            transition={{ duration: 0.24, ease: "easeOut" }}
          />
          <motion.div
            className="pointer-events-none absolute inset-x-12 top-0 hidden h-px bg-gradient-to-r from-transparent via-white/80 to-transparent md:block"
            animate={{ opacity: focused ? 1 : hovered ? 0.82 : 0.48 }}
          />
        </>
      ) : null}
      <motion.div
        animate={{
          scale: focused ? 1.12 : hovered ? 1.06 : 1,
        }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="pointer-events-none absolute left-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-emerald-800 dark:text-emerald-300"
      >
        <Icon className="size-[1.05rem] text-emerald-800 dark:text-emerald-300" strokeWidth={2.6} />
      </motion.div>
      <Input
        {...props}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onPointerEnter={(event) => {
          setHovered(true);
          onPointerEnter?.(event);
        }}
        onPointerLeave={(event) => {
          setHovered(false);
          onPointerLeave?.(event);
        }}
        className={cn(
          "relative z-[1] h-12 appearance-none rounded-[1.2rem] border border-white/60 bg-white pl-11 text-base text-slate-700 caret-emerald-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-12px_30px_rgba(255,255,255,0.2)] [-webkit-appearance:none] transition duration-300 placeholder:text-slate-400 hover:border-emerald-300/85 hover:bg-white focus-visible:border-emerald-400 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-emerald-200/55 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:caret-emerald-300 dark:shadow-none dark:placeholder:text-slate-500 dark:hover:border-emerald-500/70 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800 dark:focus-visible:ring-emerald-400/25 sm:text-[14px]",
          trailing ? "pr-12" : "",
          className,
        )}
      />
      {trailing ? (
        <div
          className="absolute right-3 top-1/2 z-10 -translate-y-1/2"
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
        >
          {trailing}
        </div>
      ) : null}
    </motion.div>
  );
}
