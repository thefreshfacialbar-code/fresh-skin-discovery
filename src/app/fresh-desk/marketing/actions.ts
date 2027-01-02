"use server";
import { revalidatePath } from "next/cache";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { makeTrackingUrl } from "@/lib/marketingHub";

async function businessId() {
  const session = await requireFreshDeskOwnerAdmin();
  if (!session) throw new Error("Not authorized.");
  return session.employee.business_id;
}
function field(form: FormData, key: string) { return String(form.get(key) ?? "").trim(); }
function optional(form: FormData, key: string) { return field(form,key) || null; }
function validateDate(date: string | null) {
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid date.");
  return date;
}
function refresh() { revalidatePath("/fresh-desk/marketing"); }
export async function saveCampaign(form: FormData) {
  const business_id = await businessId();
  const id = optional(form, "id");
  const name = field(form,"name");
  if (!name || name.length > 160) throw new Error("Campaign name must be 1–160 characters.");
  const status = field(form,"status") || "draft";
  if (!["draft","planned","active","completed","archived"].includes(status)) throw new Error("Invalid status.");
    
  const record = {
    name, objective: optional(form,"objective"), status,
    start_date: validateDate(optional(form,"start_date")),
    end_date: validateDate(optional(form,"end_date")),
    notes: optional(form,"notes"), updated_at: new Date().toISOString(),
  };
  if (id) {
    const {data,error} = await supabaseAdmin.from("marketing_campaigns").update(record)
      .eq("id",id).eq("business_id",business_id).select("id").maybeSingle();
    if(error || !data) throw new Error(error?.message || "Campaign not found.");
  } else {
    const {error} = await supabaseAdmin.from("marketing_campaigns").insert({...record,business_id});
    if(error) throw new Error(error.message);
  }
  refresh();
}
export async function saveActivity(form: FormData) {
  const business_id = await businessId();
  const id = optional(form,"id");
  const campaign_id = optional(form,"campaign_id");
  if(campaign_id) {
    const {data,error} = await supabaseAdmin.from("marketing_campaigns").select("id")
      .eq("id",campaign_id).eq("business_id",business_id).maybeSingle();
    if(error || !data) throw new Error("Invalid campaign.");
  }
  const title = field(form,"title");
  const scheduled_date = validateDate(optional(form,"scheduled_date"));
  if(!title || title.length > 160 || !scheduled_date) throw new Error("Activity title and date are required.");
  const channel = field(form,"channel") || "other";
  const status = field(form,"status") || "planned";
  const content_status = optional(form, "content_status");

if (
  content_status &&
  !["needs_content", "in_review", "ready_to_publish"].includes(content_status)
) {
  throw new Error("Invalid content readiness status.");
}
  if(!["email","instagram","facebook","google","other"].includes(channel)) throw new Error("Invalid channel.");
  if(!["idea","planned","scheduled","published","completed","cancelled"].includes(status)) throw new Error("Invalid status.");
  const destination_url = optional(form,"destination_url");
  const utm_source = optional(form,"utm_source");
  const utm_medium = optional(form,"utm_medium");
  const utm_campaign = optional(form,"utm_campaign");
  const utm_content = optional(form,"utm_content");
  const utm_term = optional(form,"utm_term");
  const tracking_url = destination_url
    ? makeTrackingUrl(destination_url, {
        source: utm_source || channel, medium: utm_medium || (channel === "email" ? "email" : "social"),
        campaign: utm_campaign || title, content: utm_content || undefined, term: utm_term || undefined,
      })
    : null;
    // Multi-platform publishing and creative details
  const validPlatforms = ["instagram", "facebook", "tiktok"];

  const platforms = form.has("platforms_present")
    ? [...new Set(
        form.getAll("platforms")
          .map(value => String(value))
          .filter(value => validPlatforms.includes(value))
      )]
    : null;

  if (platforms !== null && platforms.length === 0) {
    throw new Error("Select at least one publishing platform.");
  }

  const media_format = optional(form, "media_format");
  if (
    media_format &&
    !["single_image", "carousel", "short_video"].includes(media_format)
  ) {
    throw new Error("Invalid media format.");
  }

  const media_brief = optional(form, "media_brief");
  const media_url = optional(form, "media_url");
  const instagram_caption = optional(form, "instagram_caption");
  const facebook_caption = optional(form, "facebook_caption");
  const tiktok_caption = optional(form, "tiktok_caption");

  const mediaFields = {
    ...(platforms !== null ? { platforms } : {}),
    ...(form.has("media_format") ? { media_format: media_format || "single_image" } : {}),
    ...(form.has("media_brief") ? { media_brief: media_brief || "" } : {}),
    ...(form.has("media_url") ? { media_url } : {}),
    ...(form.has("instagram_caption") ? { instagram_caption } : {}),
    ...(form.has("facebook_caption") ? { facebook_caption } : {}),
    ...(form.has("tiktok_caption") ? { tiktok_caption } : {}),
  };
  const record = {
  campaign_id, title, channel, status, scheduled_date, destination_url,
  ...(form.has("content_status") ? {
    content_status: content_status || "needs_content"
  } : {}),
    utm_source: destination_url ? utm_source || channel : null,
    utm_medium: destination_url ? utm_medium || (channel === "email" ? "email" : "social") : null,
    utm_campaign: destination_url ? utm_campaign || title : null,
        utm_content, utm_term, tracking_url, notes: optional(form,"notes"),
    ...mediaFields,
    updated_at: new Date().toISOString(),
  };
  if(id) {
    const {data,error} = await supabaseAdmin.from("marketing_activities").update(record)
      .eq("id",id).eq("business_id",business_id).select("id").maybeSingle();
    if(error || !data) throw new Error(error?.message || "Activity not found.");
  } else {
    const {error} = await supabaseAdmin.from("marketing_activities").insert({...record,business_id});
    if(error) throw new Error(error.message);
  }
  refresh();
}
export async function deleteActivity(form: FormData) {
  const business_id = await businessId();
  const id = field(form,"id");
  if(!id) throw new Error("Missing activity.");
  const {error} = await supabaseAdmin.from("marketing_activities").delete()
    .eq("id",id).eq("business_id",business_id);
  if(error) throw new Error(error.message);
  refresh();
}
export async function markActivityPublished(form: FormData) {
  const business_id = await businessId();

  const activity_id = field(form, "activity_id");
  const platform = field(form, "platform");
  const published_url = optional(form, "published_url");

  if (!activity_id) {
    throw new Error("Activity is required.");
  }

  if (!["instagram", "facebook", "tiktok"].includes(platform)) {
    throw new Error("Invalid publishing platform.");
  }

  if (published_url) {
    let url: URL;

    try {
      url = new URL(published_url);
    } catch {
      throw new Error("Invalid published post URL.");
    }

    if (!["https:", "http:"].includes(url.protocol)) {
      throw new Error("Published post URL must use HTTP or HTTPS.");
    }
  }

  const { data: activity, error: activityError } =
    await supabaseAdmin
      .from("marketing_activities")
      .select("id,platforms,content_status")
      .eq("id", activity_id)
      .eq("business_id", business_id)
      .maybeSingle();

  if (activityError || !activity) {
    throw new Error("Activity not found.");
  }

  if (!activity.platforms?.includes(platform)) {
    throw new Error("Platform is not selected for this activity.");
  }

  if (activity.content_status !== "ready_to_publish") {
    throw new Error("Content must be ready to publish.");
  }

    const { data: existing, error: existingError } =
    await supabaseAdmin
      .from("marketing_activity_publications")
      .select("id,status")
      .eq("business_id", business_id)
      .eq("activity_id", activity_id)
      .eq("platform", platform)
      .maybeSingle();

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (existing?.status === "published") {
    throw new Error("This platform is already marked as published.");
  }

  const publicationRecord = {
    business_id,
    activity_id,
    platform,
    status: "published",
    publishing_method: "manual",
    published_at: new Date().toISOString(),
    published_url,
    external_post_id: null,
    error_message: null,
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    const { error } = await supabaseAdmin
      .from("marketing_activity_publications")
      .update(publicationRecord)
      .eq("id", existing.id)
      .eq("business_id", business_id)
      .neq("status", "published")
      .select("id")
      .single();

    if (error) {
      throw new Error(error.message);
    }
  } else {
    const { error } = await supabaseAdmin
      .from("marketing_activity_publications")
      .insert(publicationRecord);

    if (error) {
      throw new Error(error.message);
    }
  }

  refresh();
}