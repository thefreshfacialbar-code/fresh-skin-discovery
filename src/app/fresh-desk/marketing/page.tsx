import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import MarketingHubClient from "./MarketingHubClient";
import type { MarketingActivity, MarketingCampaign } from "@/lib/marketingHub";

export default async function MarketingPage() {
  const session = await requireFreshDeskOwnerAdmin();
  if(!session) redirect("/fresh-desk");
  const businessId = session.employee.business_id;
  const [campaignResult, activityResult] = await Promise.all([
    supabaseAdmin.from("marketing_campaigns")
      .select("id,name,objective,status,start_date,end_date,notes")
      .eq("business_id",businessId).order("created_at",{ascending:false}),
    supabaseAdmin.from("marketing_activities")
      .select("id,campaign_id,title,channel,status,scheduled_date,destination_url,utm_source,utm_medium,utm_campaign,utm_content,utm_term,tracking_url,notes")
      .eq("business_id",businessId).order("scheduled_date",{ascending:true}),
  ]);
  if(campaignResult.error || activityResult.error) {
    console.error("Marketing Hub load failed",campaignResult.error,activityResult.error);
    return <main className="min-h-screen bg-[#FAF7F1] px-6 py-10">
      <Link href="/fresh-desk">← Fresh 360</Link>
      <p className="mt-6 text-red-700">Marketing data could not load. Confirm the SQL migration has been run.</p>
    </main>;
  }
  return <main className="min-h-screen bg-[#FAF7F1] px-6 py-10 text-[#302C2A]">
    <div className="mx-auto max-w-6xl">
      <Link href="/fresh-desk" className="text-sm font-semibold text-[#6D617C]">← Fresh 360</Link>
      <h1 className="mt-6 text-4xl" style={{fontFamily:"Georgia, 'Times New Roman', serif"}}>Marketing Hub</h1>
      <p className="mt-2 text-[#5A5553]">Plan campaigns, schedule marketing activities, and create trackable links.</p>
      <Link
  href="/fresh-desk/marketing/planner"
  className="mb-5 inline-block rounded-full bg-[#6D617C] px-5 py-3 text-sm font-semibold text-white"
>
  ✨ Suggested Marketing Ideas
</Link>
      <Link href="/fresh-desk/marketing/planner" className="mt-5 inline-block rounded-full bg-[#6D617C] px-5 py-2 text-sm font-semibold text-white">Open Marketing Planner</Link>
      <MarketingHubClient campaigns={(campaignResult.data || []) as MarketingCampaign[]}
        activities={(activityResult.data || []) as MarketingActivity[]} />
    </div>
  </main>;
}
