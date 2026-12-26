"use server";
import { revalidatePath } from "next/cache";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { generatePlaybook } from "@/lib/marketingPlaybook";
import { makeTrackingUrl } from "@/lib/marketingHub";
const path="/fresh-desk/marketing/planner";
async function getBusinessId() {
 const session=await requireFreshDeskOwnerAdmin();
 if(!session) throw new Error("Not authorized");
 return session.employee.business_id;
}
function stringValue(form:FormData,key:string){return String(form.get(key)??"").trim();}
function limited(form:FormData,key:string,max=3000){const v=stringValue(form,key);if(v.length>max)throw new Error(`${key} is too long`);return v;}
export async function generatePlan(form:FormData) {
 const business_id=await getBusinessId();
 const start=stringValue(form,"start_date");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start))throw new Error("Choose a start date.");
 const ideas=generatePlaybook(start);
 const batch_id=crypto.randomUUID();
 const records=ideas.map(i=>({
   business_id,batch_id,suggested_date:i.date,title:i.title,channel:i.channel,
   campaign_name:i.campaign,objective:i.objective,audience:i.audience,
   content_draft:i.draft,call_to_action:i.cta,destination_url:i.destination,
   utm_source:i.source,utm_medium:i.medium,utm_campaign:i.campaign,
   utm_content:i.content,status:"pending",
 }));
 const {error}=await supabaseAdmin.from("marketing_plan_suggestions").insert(records);
 if(error)throw new Error(error.message);
 revalidatePath(path);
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
 const update={title,suggested_date,channel,campaign_name,objective,audience,content_draft,
  call_to_action,destination_url:destination_url||null,utm_source,utm_medium,utm_campaign,utm_content,
  updated_at:new Date().toISOString()};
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
 const {data:activity,error:activityError}=await supabaseAdmin.from("marketing_activities")
   .insert({business_id,campaign_id,title,channel,status:"planned",scheduled_date:suggested_date,
    destination_url:destination_url||null,utm_source:utm_source||channel,
    utm_medium:utm_medium||(channel==="email"?"email":"social"),
    utm_campaign:utm_campaign||campaign_name,utm_content:utm_content||null,tracking_url,
    notes:`Objective: ${objective}\nAudience: ${audience}\nCTA: ${call_to_action}\n\nDraft:\n${content_draft}`})
   .select("id").single();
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
