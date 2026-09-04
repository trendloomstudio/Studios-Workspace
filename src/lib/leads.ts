import type { LeadSource } from "@/types/crm";

export const LEAD_SOURCES: { value: LeadSource; label: string }[] = [
  { value: "social_media", label: "Social Media" },
  { value: "website", label: "Website" },
  { value: "referral", label: "Referral" },
  { value: "freelancer", label: "Freelancer" },
  { value: "existing_customer", label: "Existing Customer" },
  { value: "partner", label: "Partner" },
  { value: "other", label: "Other" },
];

export function getLeadSourceLabel(source: LeadSource | string): string {
  const match = LEAD_SOURCES.find((s) => s.value === source);
  if (match) return match.label;
  return source.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
