import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import MarketingHubClient from "./MarketingHubClient";
import type { MarketingActivity, MarketingCampaign } from "@/lib/marketingHub";
import type { ActivityPublication } from "./MarketingHubClient";

export default async function MarketingPage() {
  const session = await requireFreshDeskOwnerAdmin();
  if (!session) redirect("/fresh-desk");
  const businessId = session.employee.business_id;
 const [
  campaignResult,
  activityResult,
  eventResult,
  taskResult,
  suggestionResult,
  publicationResult,
] = await Promise.all([
  supabaseAdmin.from("marketing_campaigns")
    .select("id,name,objective,status,start_date,end_date,notes")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false }),

  supabaseAdmin.from("marketing_activities")
   .select("id,campaign_id,title,channel,status,content_status,scheduled_date,destination_url,utm_source,utm_medium,utm_campaign,utm_content,utm_term,tracking_url,notes,platforms,media_format,media_brief,media_url,instagram_caption,facebook_caption,tiktok_caption")
    .eq("business_id", businessId)
    .order("scheduled_date", { ascending: true }),
    supabaseAdmin.from("marketing_calendar_events")
      .select("id,title,event_date,event_type,description,repeat_annually")
      .eq("business_id", businessId).order("event_date", {ascending:true}),
    supabaseAdmin.from("marketing_tasks")
      .select("id,title,due_date,status")
      .eq("business_id", businessId).not("due_date", "is", null).order("due_date", {ascending:true}),
    supabaseAdmin.from("marketing_plan_suggestions")
      .select("id,title,suggested_date,status")
      .eq("business_id", businessId).eq("status", "pending").order("suggested_date", {ascending:true}),
      supabaseAdmin
      .from("marketing_activity_publications")
      .select("id,activity_id,platform,status,publishing_method,published_at,published_url")
      .eq("business_id", businessId),
    ]);
  const errors = [
  campaignResult.error,
  activityResult.error,
  eventResult.error,
  taskResult.error,
  suggestionResult.error,
  publicationResult.error,
].filter(Boolean);
  if (errors.length) {
    console.error("Marketing Hub load failed", ...errors);
    return <main className="min-h-screen bg-[#FAF7F1] px-6 py-10">
      <Link href="/fresh-desk">← Fresh 360</Link>
      <p className="mt-6 text-red-700">Marketing calendar data could not load. Check the server logs.</p>
    </main>;
  }
  return <main className="min-h-screen bg-[#FAF7F1] px-6 py-10 text-[#302C2A]">
    <div className="mx-auto max-w-6xl">
      <Link href="/fresh-desk" className="text-sm font-semibold text-[#6D617C]">← Fresh 360</Link>
      <h1 className="mt-6 text-4xl" style={{fontFamily:"Georgia, 'Times New Roman', serif"}}>Marketing Hub</h1>
      <p className="mt-2 text-[#5A5553]">Plan campaigns, schedule activities, and coordinate your marketing calendar.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/fresh-desk/marketing/planner" className="inline-block rounded-full bg-[#6D617C] px-5 py-3 text-sm font-semibold text-white">✨ Suggested Marketing Ideas</Link>
        <Link href="/fresh-desk/marketing/planning" className="inline-block rounded-full border border-[#6D617C] px-5 py-3 text-sm font-semibold text-[#6D617C]">Planning & Tasks</Link>
      </div>
      <MarketingHubClient
        campaigns={(campaignResult.data || []) as MarketingCampaign[]}
        activities={(activityResult.data || []) as MarketingActivity[]}
        events={eventResult.data || []}
        tasks={taskResult.data || []}
        suggestions={suggestionResult.data || []}
        publications={publicationResult.data || []}
      />
    </div>
  </main>;
}
