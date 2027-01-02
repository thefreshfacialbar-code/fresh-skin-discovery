"use server";
import { revalidatePath } from "next/cache";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { makeTrackingUrl } from "@/lib/marketingHub";
const path="/fresh-desk/marketing/planner";
async function getBusinessId() {
 const session=await requireFreshDeskOwnerAdmin();
 if(!session) throw new Error("Not authorized");
 return session.employee.business_id;
}
function stringValue(form:FormData,key:string){return String(form.get(key)??"").trim();}
function limited(form:FormData,key:string,max=3000){const v=stringValue(form,key);if(v.length>max)throw new Error(`${key} is too long`);return v;}

export async function generatePlan(form: FormData) {
  const business_id = await getBusinessId();
  const start = stringValue(form, "start_date");

  const [year, month, day] = start.split("-").map(Number);
  const startDate = new Date(Date.UTC(year, month - 1, day));

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    !Number.isFinite(startDate.getTime()) ||
    startDate.toISOString().slice(0, 10) !== start
  ) {
    throw new Error("Choose a valid start date.");
  }

  type ContentType =
    | "education"
    | "service"
    | "skin_discovery"
    | "engagement";

  type Season =
    | "winter"
    | "spring"
    | "summer"
    | "fall";

  const getSeason = (monthNumber: number): Season => {
    if ([12, 1, 2].includes(monthNumber)) return "winter";
    if ([3, 4, 5].includes(monthNumber)) return "spring";
    if ([6, 7, 8].includes(monthNumber)) return "summer";
    return "fall";
  };

  const { data: templates, error: templateError } =
    await supabaseAdmin
      .from("marketing_playbook_templates")
      .select(
  "id,title,channel,objective,audience,content_draft,call_to_action,content_type,season,platforms,media_format,media_brief",
)
      .eq("business_id", business_id)
      .eq("active", true)
      .order("created_at", { ascending: true });

  if (templateError) {
    throw new Error(templateError.message);
  }

  const rotation: ContentType[][] = [
    ["education", "service", "skin_discovery"],
    ["education", "service", "engagement"],
    ["education", "skin_discovery", "service"],
    ["education", "service", "engagement"],
  ];

  // Monday = 1, Wednesday = 3, Friday = 5.
  const daysUntilMonday =
    (8 - startDate.getUTCDay()) % 7;

  const firstMonday = new Date(startDate);
  firstMonday.setUTCDate(
    firstMonday.getUTCDate() + daysUntilMonday,
  );

  const usage = new Map<string, number>();

  const records = rotation.flatMap((week, weekIndex) =>
    week.map((contentType, dayIndex) => {
      const scheduledDate = new Date(firstMonday);
      scheduledDate.setUTCDate(
        scheduledDate.getUTCDate() +
          weekIndex * 7 +
          dayIndex * 2,
      );

      const suggested_date = scheduledDate
        .toISOString()
        .slice(0, 10);

      const season = getSeason(
        scheduledDate.getUTCMonth() + 1,
      );

      const matching = (templates ?? []).filter(
        (template) =>
          template.content_type === contentType &&
          (template.season === season ||
            template.season === "year_round"),
      );

      if (!matching.length) {
        throw new Error(
          `Missing active ${contentType} template for ${season}. ` +
            `Add one in Marketing Hub Phase 3.`,
        );
      }

      // Rotate templates rather than repeating the first match.
      const key = `${contentType}:${season}`;
      const count = usage.get(key) ?? 0;
      const template = matching[count % matching.length];
      usage.set(key, count + 1);

      const channel = (
        ["email", "instagram", "facebook", "other"].includes(
          template.channel,
        )
          ? template.channel
          : "instagram"
      ) as "email" | "instagram" | "facebook" | "other";

      const campaign_name =
        `${season}_${contentType}`
          .replace(/[^a-z0-9_]/g, "_");

      const destination_url =
        contentType === "skin_discovery"
          ? "https://discovery.thefreshfacialbar.com/discovery"
          : null;

      return {
        business_id,
        suggested_date,
        title: template.title,
        channel,
        campaign_name,
        platforms: template.platforms ?? ["instagram", "facebook"],
        media_format: template.media_format ?? "single_image",
        media_brief: template.media_brief ?? "",
        objective: template.objective ?? "",
        audience: template.audience ?? "",
        content_draft: template.content_draft ?? "",
        call_to_action: template.call_to_action ?? "",
        destination_url,
        utm_source:
          channel === "email" ? "newsletter" : channel,
        utm_medium:
          channel === "email" ? "email" : "social",
        utm_campaign: campaign_name,
        utm_content:
          `${contentType}_week_${weekIndex + 1}`,
        status: "pending",
      };
    }),
  );

  const batch_id = crypto.randomUUID();

  const { error } = await supabaseAdmin
    .from("marketing_plan_suggestions")
    .insert(
      records.map((record) => ({
        ...record,
        batch_id,
      })),
    );

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(path);
  revalidatePath("/fresh-desk/marketing");
}

export async function updateSuggestion(form:FormData) {
 const business_id=await getBusinessId();
 const id=stringValue(form,"id");
 const action=stringValue(form,"action");
 if(!["save","dismiss","approve"].includes(action))throw new Error("Invalid action");
 const {data:original,error:lookupError}=await supabaseAdmin.from("marketing_plan_suggestions")
  .select("*").eq("id",id).eq("business_id",business_id).maybeSingle();
 if(lookupError || !original)throw new Error("Suggestion not found");
 if(original.status!=="pending")throw new Error("This suggestion has already been reviewed.");
 if(action==="dismiss"){
   const {error}=await supabaseAdmin.from("marketing_plan_suggestions")
    .update({status:"dismissed",updated_at:new Date().toISOString()}).eq("id",id).eq("business_id",business_id).eq("status","pending");
   if(error)throw new Error(error.message);
   revalidatePath(path);return;
 }
 const title=limited(form,"title",160);
 const suggested_date=limited(form,"suggested_date",10);
 const channel=limited(form,"channel",30);
 const campaign_name=limited(form,"campaign_name",160);
 const objective=limited(form,"objective");
 const audience=limited(form,"audience");
 const content_draft=limited(form,"content_draft",12000);
 const call_to_action=limited(form,"call_to_action");
 const destination_url=limited(form,"destination_url",2000);
 if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(suggested_date)||!campaign_name)throw new Error("Title, date and campaign are required");
 if(!["email","instagram","facebook","other"].includes(channel))throw new Error("Invalid channel");
 const utm_source=limited(form,"utm_source",160);
 const utm_medium=limited(form,"utm_medium",160);
 const utm_campaign=limited(form,"utm_campaign",160);
 const utm_content=limited(form,"utm_content",160);

const validPlatforms = ["instagram", "facebook", "tiktok"];

const platforms = form.has("platforms")
  ? [...new Set(
      form.getAll("platforms")
        .map((value) => String(value))
        .filter((value) => validPlatforms.includes(value))
    )]
  : (original.platforms ?? ["instagram", "facebook"]);

if (platforms.length === 0) {
  throw new Error("Select at least one publishing platform");
}

const media_format = form.has("media_format")
  ? limited(form, "media_format", 30)
  : (original.media_format ?? "single_image");

if (!["single_image", "carousel", "short_video"].includes(media_format)) {
  throw new Error("Invalid media format");
}

const media_brief = form.has("media_brief")
  ? limited(form, "media_brief", 3000)
  : (original.media_brief ?? "");

const media_url = form.has("media_url")
  ? limited(form, "media_url", 2000)
  : (original.media_url ?? "");

const instagram_caption = form.has("instagram_caption")
  ? limited(form, "instagram_caption", 5000)
  : (original.instagram_caption ?? "");

const facebook_caption = form.has("facebook_caption")
  ? limited(form, "facebook_caption", 5000)
  : (original.facebook_caption ?? "");

const tiktok_caption = form.has("tiktok_caption")
  ? limited(form, "tiktok_caption", 5000)
  : (original.tiktok_caption ?? "");

 
const update = {
  title,
  suggested_date,
  channel,
  campaign_name,
  objective,
  audience,
  content_draft,
  call_to_action,
  destination_url: destination_url || null,
  utm_source,
  utm_medium,
  utm_campaign,
  utm_content,
  platforms,
  media_format,
  media_brief,
  media_url: media_url || null,
  instagram_caption: instagram_caption || null,
  facebook_caption: facebook_caption || null,
  tiktok_caption: tiktok_caption || null,
  updated_at: new Date().toISOString(),
};

 if(action==="save"){
   const {error}=await supabaseAdmin.from("marketing_plan_suggestions").update(update)
     .eq("id",id).eq("business_id",business_id).eq("status","pending");
   if(error)throw new Error(error.message);
   revalidatePath(path);return;
 }
 // Use a stable campaign name and reuse existing campaign, if one exists.
 const {data:existing,error:findError}=await supabaseAdmin.from("marketing_campaigns")
   .select("id").eq("business_id",business_id).eq("name",campaign_name).limit(1);
 if(findError)throw new Error(findError.message);
 let campaign_id:string;
 if(existing?.length)campaign_id=existing[0].id;
 else {
   const {data:created,error}=await supabaseAdmin.from("marketing_campaigns")
     .insert({business_id,name:campaign_name,status:"planned",objective}).select("id").single();
   if(error||!created)throw new Error(error?.message||"Could not create campaign");
   campaign_id=created.id;
 }
 const tracking_url=destination_url?makeTrackingUrl(destination_url,{
   source:utm_source||channel,medium:utm_medium||(channel==="email"?"email":"social"),
   campaign:utm_campaign||campaign_name,content:utm_content||undefined}):null;
 // Mark the suggestion first to prevent duplicate approvals. Roll back if activity insert fails.
 const {data:claimed,error:claimError}=await supabaseAdmin.from("marketing_plan_suggestions")
   .update({...update,status:"approved"}).eq("id",id).eq("business_id",business_id)
   .eq("status","pending").select("id").maybeSingle();
 if(claimError||!claimed)throw new Error(claimError?.message||"Suggestion already reviewed.");
 
const { data: activity, error: activityError } =
  await supabaseAdmin
    .from("marketing_activities")
    .insert({
      business_id,
      campaign_id,
      title,
      channel,
      status: "planned",
      scheduled_date: suggested_date,
      destination_url: destination_url || null,
      utm_source: utm_source || channel,
      utm_medium:
        utm_medium || (channel === "email" ? "email" : "social"),
      utm_campaign: utm_campaign || campaign_name,
      utm_content: utm_content || null,
      tracking_url,

      // Multi-platform publishing
      platforms,
      media_format,
      media_brief,
      media_url: media_url || null,

      // Platform-specific captions
      instagram_caption: instagram_caption || null,
      facebook_caption: facebook_caption || null,
      tiktok_caption: tiktok_caption || null,

      notes:
        `Objective: ${objective}\n` +
        `Audience: ${audience}\n` +
        `CTA: ${call_to_action}\n\n` +
        `Draft:\n${content_draft}`,
    })
    .select("id")
    .single();

 if(activityError||!activity){
   await supabaseAdmin.from("marketing_plan_suggestions").update({status:"pending"})
     .eq("id",id).eq("business_id",business_id).eq("status","approved").is("activity_id",null);
   throw new Error(activityError?.message||"Could not add activity");
 }
 const {error:linkError}=await supabaseAdmin.from("marketing_plan_suggestions")
   .update({activity_id:activity.id}).eq("id",id).eq("business_id",business_id);
 if(linkError)throw new Error(linkError.message);
 revalidatePath(path);revalidatePath("/fresh-desk/marketing");
}
