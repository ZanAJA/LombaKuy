export type SocialPlatform = "instagram" | "tiktok" | "linkedin" | "x" | "facebook" | "youtube" | "github";
export type SocialLink = { platform: SocialPlatform; href: string };

// Add the confirmed LombaKuy account URLs here; never link to guessed profiles.
export const socialLinks: SocialLink[] = [];
