import "server-only";
import Link from "next/link";
import {redirect} from "next/navigation";
import {requireFreshDeskOwnerAdmin} from "@/lib/requireFreshDeskEmployee";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import PlannerClient from "./PlannerClient";
export default async function PlannerPage(){
 const session=await requireFreshDeskOwnerAdmin();
 if(!session)redirect("/fresh-desk");
 const {data,error}=await supabaseAdmin.from("marketing_plan_suggestions")
  
.select(
  "id,batch_id,suggested_date,title,channel,campaign_name,objective,audience,content_draft,call_to_action,destination_url,utm_source,utm_medium,utm_campaign,utm_content,status,activity_id,platforms,media_format,media_brief,media_url,instagram_caption,facebook_caption,tiktok_caption",
)

  .eq("business_id",session.employee.business_id).order("created_at",{ascending:false}).limit(150);
 return <main className="min-h-screen bg-[#FAF7F1] px-6 py-10 text-[#302C2A]">
  <div className="mx-auto max-w-6xl">
   <Link href="/fresh-desk/marketing" className="text-sm font-semibold text-[#6D617C]">← Marketing Hub</Link>
   <h1 className="mt-6 text-4xl" style={{fontFamily:"Georgia, 'Times New Roman', serif"}}>Marketing Planner</h1>
   <p className="mt-3 text-[#5A5553]">Generate a 30-day plan from the built-in playbook, review each idea, and add approved activities to your calendar. No AI API required.</p>
   {error?<p className="mt-6 text-red-700">Unable to load planner. Run the Phase 2 SQL migration.</p>:<PlannerClient suggestions={data??[]}/>}
  </div>
 </main>;
}
