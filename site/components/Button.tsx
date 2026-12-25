import type { ComponentProps } from "react";

const looks = {
  main: "min-h-12 bg-ink px-6 text-[17px] font-bold text-mist enabled:hover:brightness-125",
  quiet: "min-h-11 border border-soft px-4 enabled:hover:bg-white/55 md:min-h-10",
};

export function Button({ look = "quiet", className = "", ...rest }: ComponentProps<"button"> & { look?: keyof typeof looks }) {
  return <button type="button" className={`transition duration-150 enabled:active:translate-y-px ${looks[look]} ${className}`} {...rest} />;
}
