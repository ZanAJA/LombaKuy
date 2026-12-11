export type SocialPlatform = "instagram" | "x" | "linkedin" | "email";
export type SocialLink = { platform: SocialPlatform; href: string };

// Kompekan's own accounts, in footer order (confirmed by the owner). Email is written as "mailto:...".
// An empty href shows the icon as "belum tersedia" without a link; never put a guessed profile here.
export const socialLinks: SocialLink[] = [
  { platform: "instagram", href: "https://www.instagram.com/zan_noorr/" },
  { platform: "x", href: "https://x.com/regularzan" },
  { platform: "linkedin", href: "https://www.linkedin.com/in/aldin-izyan-noor-a52b79318/" },
  { platform: "email", href: "mailto:izyannoor123@gmail.com" },
];
