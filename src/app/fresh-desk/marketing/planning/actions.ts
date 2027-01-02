'use server';
import { revalidatePath } from 'next/cache';
import { requireFreshDeskOwnerAdmin, requireFreshDeskEmployee } from '@/lib/requireFreshDeskEmployee';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { notifyMarketingTask, retryMarketingNotification } from '@/lib/marketingTaskNotifications';
const hub='/fresh-desk/marketing/planning'; const mine='/fresh-desk/my-tasks';
function str(form:FormData,key:string){return String(form.get(key)??'').trim();}
function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));}
function check(result:{error?:{message:string}|null}){if(result.error) throw new Error(result.error.message);}
async function owner(){const session=await requireFreshDeskOwnerAdmin();if(!session) throw new Error('Owner access required');return session.employee;}
async function employee(){const session=await requireFreshDeskEmployee();if(!session) throw new Error('Sign in required');return session.employee;}
function refresh(){revalidatePath(hub);revalidatePath(mine);}
export async function saveMonthNotes(form:FormData){
 const user=await owner();const month=str(form,'month');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Invalid month');
 check(await supabaseAdmin.from('marketing_month_notes').upsert({business_id:user.business_id,month_key:`${month}-01`,notes:str(form,'notes'),updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'business_id,month_key'}));refresh();
}
export async function saveCalendarEvent(form:FormData){
 const user=await owner();const title=str(form,'title');const date=str(form,'event_date');if(!title||!validDate(date))throw new Error('Title and valid date required');
 const type=str(form,'event_type');if(!['event','holiday','milestone'].includes(type))throw new Error('Invalid event type');
 check(await supabaseAdmin.from('marketing_calendar_events').insert({business_id:user.business_id,title,event_date:date,event_type:type,description:str(form,'description'),repeat_annually:form.get('repeat_annually')==='on',created_by:user.id}));refresh();
}
export async function deleteCalendarEvent(form:FormData){const user=await owner();check(await supabaseAdmin.from('marketing_calendar_events').delete().eq('id',str(form,'id')).eq('business_id',user.business_id));refresh();}


export async function savePlaybookTemplate(form: FormData) {
  const user = await owner();

  const title = str(form, "title");
  if (!title) throw new Error("Title required");

  const id = str(form, "id");

  const contentType = str(form, "content_type") || "engagement";
  const season = str(form, "season") || "year_round";

  const validContentTypes = [
    "education",
    "service",
    "skin_discovery",
    "engagement",
  ];

  const validSeasons = [
    "year_round",
    "winter",
    "spring",
    "summer",
    "fall",
  ];

  if (!validContentTypes.includes(contentType)) {
    throw new Error("Invalid content type");
  }

  if (!validSeasons.includes(season)) {
    throw new Error("Invalid season");
  }

  const validPlatforms = ["instagram", "facebook", "tiktok"];

  const platforms = form
    .getAll("platforms")
    .map((value) => String(value))
    .filter((value) => validPlatforms.includes(value));

  const uniquePlatforms = [...new Set(platforms)];

  if (uniquePlatforms.length === 0) {
    throw new Error("Select at least one publishing platform");
  }

  const mediaFormat = str(form, "media_format") || "single_image";

  const validMediaFormats = [
    "single_image",
    "carousel",
    "short_video",
  ];

  if (!validMediaFormats.includes(mediaFormat)) {
    throw new Error("Invalid media format");
  }

  const mediaBrief = str(form, "media_brief");

  const primaryChannel = uniquePlatforms.includes("instagram")
    ? "instagram"
    : uniquePlatforms.includes("facebook")
      ? "facebook"
      : "other";

  const data = {
    business_id: user.business_id,
    title,
    channel: primaryChannel,
    objective: str(form, "objective"),
    audience: str(form, "audience"),
    content_draft: str(form, "content_draft"),
    call_to_action: str(form, "call_to_action"),
    content_type: contentType,
    season,
    platforms: uniquePlatforms,
    media_format: mediaFormat,
    media_brief: mediaBrief,
    active: form.get("active") === "on",
    updated_at: new Date().toISOString(),
  };

  if (id) {
    check(
      await supabaseAdmin
        .from("marketing_playbook_templates")
        .update(data)
        .eq("id", id)
        .eq("business_id", user.business_id),
    );
  } else {
    check(
      await supabaseAdmin
        .from("marketing_playbook_templates")
        .insert(data),
    );
  }

  refresh();
}
export async function saveCampaignBrief(form:FormData){
 const user=await owner();const campaignId=str(form,'campaign_id');
 const {data:campaign,error}=await supabaseAdmin.from('marketing_campaigns').select('id').eq('id',campaignId).eq('business_id',user.business_id).maybeSingle();check({error});if(!campaign)throw new Error('Campaign not found');
 check(await supabaseAdmin.from('marketing_campaign_briefs').upsert({business_id:user.business_id,campaign_id:campaignId,goal:str(form,'goal'),target_audience:str(form,'target_audience'),offer:str(form,'offer'),key_message:str(form,'key_message'),channels:str(form,'channels'),updated_at:new Date().toISOString()},{onConflict:'campaign_id'}));refresh();
}
async function getEmployee(id:string,businessId:string){const {data,error}=await supabaseAdmin.from('employees').select('id,email,first_name,last_name,active').eq('id',id).eq('business_id',businessId).eq('active',true).maybeSingle();check({error});if(!data)throw new Error('Active employee not found');return data;}
async function log(taskId:string,businessId:string,actorId:string,action:string,comment=''){
 check(await supabaseAdmin.from('marketing_task_history').insert({task_id:taskId,business_id:businessId,actor_id:actorId,action,comment}));
}
export async function createMarketingTask(form:FormData){
 const user=await owner();const title=str(form,'title');const assignee=str(form,'assigned_to');if(!title||!assignee)throw new Error('Title and assignee required');
 const assigned=await getEmployee(assignee,user.business_id);const due=str(form,'due_date');if(due&&!validDate(due))throw new Error('Invalid due date');
 const campaignId=str(form,'campaign_id');if(campaignId){const {data}=await supabaseAdmin.from('marketing_campaigns').select('id').eq('id',campaignId).eq('business_id',user.business_id).maybeSingle();if(!data)throw new Error('Campaign not found');}
 const {data:task,error}=await supabaseAdmin.from('marketing_tasks').insert({business_id:user.business_id,title,instructions:str(form,'instructions'),assigned_to:assigned.id,requested_by:user.id,due_date:due||null,campaign_id:campaignId||null}).select('id').single();check({error});if(!task)throw new Error('Task creation failed');
 await log(task.id,user.business_id,user.id,'assigned');
 if(assigned.email)await notifyMarketingTask({businessId:user.business_id,taskId:task.id,recipientEmail:assigned.email,eventType:'task_assigned',taskTitle:title});refresh();
}
export async function updateMarketingTask(form:FormData){
 const user=await employee();const id=str(form,'task_id');const action=str(form,'action');
 const {data:task,error}=await supabaseAdmin.from('marketing_tasks').select('*').eq('id',id).eq('business_id',user.business_id).maybeSingle();check({error});if(!task)throw new Error('Task not found');
 const assignee=task.assigned_to===user.id;const requestor=task.requested_by===user.id;
 let next:string;let update:Record<string,unknown>={updated_at:new Date().toISOString()};let recipientId:string|undefined;
 if(action==='start'&&assignee&&['assigned','changes_requested'].includes(task.status)){next='in_progress';}
 else if(action==='submit'&&assignee&&['assigned','in_progress','changes_requested'].includes(task.status)){
  next='submitted';update={...update,deliverable_url:str(form,'deliverable_url'),deliverable_notes:str(form,'deliverable_notes')};
  if(!update.deliverable_url&&!update.deliverable_notes)throw new Error('Provide a deliverable URL or notes');recipientId=task.requested_by;
 }
 else if(action==='changes'&&requestor&&task.status==='submitted'){
  next='changes_requested';update.review_notes=str(form,'review_notes');if(!update.review_notes)throw new Error('Explain requested changes');recipientId=task.assigned_to;
 }
 else if(action==='approve'&&requestor&&task.status==='submitted'){
  next='approved';update.review_notes=str(form,'review_notes');recipientId=task.assigned_to;
 }else throw new Error('This action is not allowed for the current task status or user');
 check(await supabaseAdmin.from('marketing_tasks').update({...update,status:next}).eq('id',id).eq('business_id',user.business_id).eq('status',task.status));
 await log(id,user.business_id,user.id,action,str(form,'review_notes')||str(form,'deliverable_notes'));
 if(recipientId){const recipient=await getEmployee(recipientId,user.business_id);if(recipient.email)await notifyMarketingTask({businessId:user.business_id,taskId:id,recipientEmail:recipient.email,eventType:action==='submit'?'work_submitted':action==='changes'?'changes_requested':'task_approved',taskTitle:task.title});}refresh();
}
export async function retryTaskEmail(form:FormData){
 const user=await owner();const id=str(form,'id');const {data}=await supabaseAdmin.from('marketing_task_notifications').select('id,business_id,status').eq('id',id).eq('business_id',user.business_id).maybeSingle();if(!data||data.status!=='failed')throw new Error('Failed notification not found');await retryMarketingNotification(id);refresh();
}
