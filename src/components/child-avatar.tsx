const COLOR_CLASSES: Record<string, string> = {
  sky: "bg-sky-100 ring-sky-300",
  grape: "bg-violet-100 ring-violet-300",
  mint: "bg-emerald-100 ring-emerald-300",
  sun: "bg-amber-100 ring-amber-300",
  coral: "bg-orange-100 ring-orange-300",
  berry: "bg-pink-100 ring-pink-300",
};

export const COLOR_LABELS: Record<string, string> = {
  sky: "Sky",
  grape: "Grape",
  mint: "Mint",
  sun: "Sun",
  coral: "Coral",
  berry: "Berry",
};

export function colorClasses(color: string) {
  return COLOR_CLASSES[color] ?? COLOR_CLASSES.sky;
}

export function ChildAvatar({
  avatar,
  color,
  size = "md",
}: {
  avatar: string;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "h-8 w-8 text-lg", md: "h-11 w-11 text-2xl", lg: "h-16 w-16 text-4xl" };
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full ring-2 ${colorClasses(color)} ${sizes[size]}`}
    >
      {avatar}
    </span>
  );
}
