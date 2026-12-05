export type SocialPlatform = "instagram" | "tiktok" | "x" | "linkedin" | "email";
export type SocialLink = { platform: SocialPlatform; href: string };

// Kompekan's own accounts, in footer order. Fill in each confirmed URL (email as "mailto:...").
// An empty href shows the icon as "belum tersedia" without a link; never put a guessed profile here.
export const socialLinks: SocialLink[] = [
  { platform: "instagram", href: "" },
  { platform: "tiktok", href: "" },
  { platform: "x", href: "" },
  { platform: "linkedin", href: "" },
  { platform: "email", href: "" },
];
