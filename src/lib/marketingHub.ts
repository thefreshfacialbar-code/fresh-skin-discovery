export type MarketingCampaign = {
  id: string; name: string; objective: string | null; status: string;
  start_date: string | null; end_date: string | null; notes: string | null;
};
export type MarketingActivity = {
  id: string;
  campaign_id: string | null;
  title: string;
  channel: string;
  status: string;
  content_status: "needs_content" | "in_review" | "ready_to_publish";
  scheduled_date: string;
  destination_url: string | null;

  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  tracking_url: string | null;
  notes: string | null;

  // Multi-platform publishing
  platforms: string[];

  // Creative assets
  media_format: string;
  media_brief: string;
  media_url: string | null;

  // Platform-specific captions
  instagram_caption: string | null;
  facebook_caption: string | null;
  tiktok_caption: string | null;
};
export function utmSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
export function makeTrackingUrl(destination: string, fields: {
  source: string; medium: string; campaign: string; content?: string; term?: string;
}) {
  const url = new URL(destination);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Destination must be an HTTP(S) URL.");
  if (!fields.source.trim() || !fields.medium.trim() || !fields.campaign.trim()) {
    throw new Error("Source, medium and campaign are required.");
  }
  url.searchParams.set("utm_source", utmSlug(fields.source));
  url.searchParams.set("utm_medium", utmSlug(fields.medium));
  url.searchParams.set("utm_campaign", utmSlug(fields.campaign));
  if (fields.content?.trim()) url.searchParams.set("utm_content", utmSlug(fields.content));
  else url.searchParams.delete("utm_content");
  if (fields.term?.trim()) url.searchParams.set("utm_term", utmSlug(fields.term));
  else url.searchParams.delete("utm_term");
  return url.toString();
}
