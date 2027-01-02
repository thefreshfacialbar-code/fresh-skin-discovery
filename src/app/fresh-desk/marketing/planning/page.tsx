import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireFreshDeskOwnerAdmin } from '@/lib/requireFreshDeskEmployee';
import { saveMonthNotes,saveCalendarEvent,deleteCalendarEvent,savePlaybookTemplate,saveCampaignBrief,createMarketingTask,retryTaskEmail } from './actions';

type Props={searchParams:Promise<{month?:string}>};
const input='border rounded px-3 py-2 w-full bg-white';const button='rounded px-4 py-2 bg-[#6D617C] text-white';
const panel='bg-white rounded-xl border p-5 space-y-3';
const datePattern=/^\d{4}-(0[1-9]|1[0-2])$/;
const label=(text:string)=> <span className="text-sm font-medium">{text}</span>;
export default async function MarketingPhase3({searchParams}:Props){
 const session=await requireFreshDeskOwnerAdmin();if(!session)redirect('/fresh-desk');
 const businessId=session.employee.business_id;const params=await searchParams;
 const now=new Date();const defaultMonth=`${now.getUTCFullYear()}-${String(now.getUTCMonth()+1).padStart(2,'0')}`;
 const month=params.month&&datePattern.test(params.month)?params.month:defaultMonth;
 const [year,number]=month.split('-').map(Number);const monthStart=`${month}-01`;
 const monthEnd=new Date(Date.UTC(year,number,0)).toISOString().slice(0,10);
 const [notes,events,templates,employees,campaigns,briefs,tasks,notifications,activities,suggestions]=await Promise.all([
  supabaseAdmin.from('marketing_month_notes').select('*').eq('business_id',businessId).eq('month_key',monthStart).maybeSingle(),
  supabaseAdmin.from('marketing_calendar_events').select('*').eq('business_id',businessId).order('event_date'),
  supabaseAdmin.from('marketing_playbook_templates').select('*').eq('business_id',businessId).order('created_at',{ascending:false}),
  supabaseAdmin.from('employees').select('id,first_name,last_name,email').eq('business_id',businessId).eq('active',true).order('first_name'),
  supabaseAdmin.from('marketing_campaigns').select('id,name').eq('business_id',businessId).order('name'),
  supabaseAdmin.from('marketing_campaign_briefs').select('*').eq('business_id',businessId),
  supabaseAdmin.from('marketing_tasks').select('*').eq('business_id',businessId).order('created_at',{ascending:false}).limit(100),
  supabaseAdmin.from('marketing_task_notifications').select('*').eq('business_id',businessId).eq('status','failed').order('created_at',{ascending:false}).limit(25),
  supabaseAdmin.from('marketing_activities').select('id,title,scheduled_date,status').eq('business_id',businessId).gte('scheduled_date',monthStart).lte('scheduled_date',monthEnd),
  supabaseAdmin.from('marketing_plan_suggestions').select('id,title,suggested_date,status').eq('business_id',businessId).gte('suggested_date',monthStart).lte('suggested_date',monthEnd),
 ]);
 const errors=[notes,events,templates,employees,campaigns,briefs,tasks,notifications,activities,suggestions].filter(x=>x.error).map(x=>x.error!.message);
 const people=employees.data??[];const names=new Map(people.map(e=>[e.id,`${e.first_name??''} ${e.last_name??''}`.trim()||e.email]));
 const entries:{date:string;title:string;kind:string}[]=[];
 for(const e of events.data??[]){const original=String(e.event_date);if(original.startsWith(month))entries.push({date:original,title:e.title,kind:e.event_type});if(e.repeat_annually){const repeated=`${month.slice(0,4)}-${original.slice(5)}`;if(repeated.startsWith(month)&&repeated!==original&&repeated<=monthEnd&&repeated.slice(5)!=='02-29')entries.push({date:repeated,title:e.title,kind:`${e.event_type} ↻`});}}
 for(const t of tasks.data??[])if(t.due_date&&String(t.due_date).startsWith(month))entries.push({date:t.due_date,title:t.title,kind:`task: ${t.status}`});
 for(const a of activities.data??[])if(a.scheduled_date)entries.push({date:a.scheduled_date,title:a.title,kind:`activity: ${a.status}`});
 for(const s of suggestions.data??[])if(s.suggested_date)entries.push({date:s.suggested_date,title:s.title,kind:`suggestion: ${s.status}`});
 entries.sort((a,b)=>a.date.localeCompare(b.date));
 const previous=new Date(Date.UTC(year,number-2,1)).toISOString().slice(0,7);const next=new Date(Date.UTC(year,number,1)).toISOString().slice(0,7);
 return <main className="min-h-screen bg-[#FAF7F1] text-[#302C2A] p-5 md:p-9 space-y-6">
  <header className="space-y-2"><Link href="/fresh-desk/marketing" className="underline">← Marketing Hub</Link><h1 className="text-3xl font-semibold">Marketing Planning</h1><p>Planning, calendar, brainstorming, playbook, and team collaboration</p><Link className="underline" href="/fresh-desk/my-tasks">Open My Tasks →</Link></header>
  {errors.length>0&&<div className="border border-red-500 p-4 rounded">Database setup needed: {errors.join('; ')}. Run <code>supabase/marketing_phase3.sql</code> first.</div>}
  <section className={panel}><div className="flex items-center justify-between"><Link href={`?month=${previous}`} className="underline">← Previous</Link><h2 className="text-xl font-semibold">{new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h2><Link href={`?month=${next}`} className="underline">Next →</Link></div><h3 className="font-semibold">Unified calendar agenda</h3>{entries.length? <ul className="divide-y">{entries.map((e,i)=><li key={i} className="py-2"><b>{e.date.slice(8)}</b> · {e.title} <span className="text-xs text-gray-500">({e.kind})</span></li>)}</ul>:<p>No scheduled items this month.</p>}</section>
  <div className="grid md:grid-cols-2 gap-5">
   <section className={panel}><h2 className="text-xl font-semibold">Monthly brainstorming notes</h2><form action={saveMonthNotes} className="space-y-3"><input type="hidden" name="month" value={month}/><textarea key={month} className={input} name="notes" rows={10} defaultValue={notes.data?.notes??''} placeholder="Ideas, promotions, partnerships, reminders…"/><button className={button}>Save notes</button></form></section>
   <section className={panel}><h2 className="text-xl font-semibold">Add holiday or calendar event</h2><form action={saveCalendarEvent} className="space-y-3">{label('Title')}<input className={input} name="title" required/>{label('Date')}<input className={input} type="date" name="event_date" defaultValue={`${month}-01`} required/><select className={input} name="event_type"><option value="holiday">Holiday</option><option value="event">Event</option><option value="milestone">Milestone</option></select><textarea className={input} name="description" placeholder="Description"/><label className="flex gap-2"><input type="checkbox" name="repeat_annually"/> Repeat every year (fixed date)</label><button className={button}>Add event</button></form><h3 className="font-semibold">Saved events</h3><ul className="space-y-2">{(events.data??[]).map(e=><li key={e.id} className="flex justify-between gap-3"><span>{e.event_date} · {e.title}{e.repeat_annually?' ↻':''}</span><form action={deleteCalendarEvent}><input type="hidden" name="id" value={e.id}/><button className="underline">Delete</button></form></li>)}</ul></section>
  
<section className={panel}>
  <h2 className="text-xl font-semibold">
    Editable marketing playbook
  </h2>

  <p className="text-sm">
    Create seasonal education, service spotlights,
    Skin Discovery, and engagement templates.
  </p>

  
<form action={savePlaybookTemplate} className="space-y-3">
  <input
    className={input}
    name="title"
    placeholder="Idea title"
    required
  />

  <label className="block">
    Content type
    <select className={input} name="content_type" defaultValue="education">
      <option value="education">Education</option>
      <option value="service">Service spotlight</option>
      <option value="skin_discovery">Skin Discovery</option>
      <option value="engagement">Engagement / Skincare tip</option>
    </select>
  </label>

  <label className="block">
    Season
    <select className={input} name="season" defaultValue="year_round">
      <option value="year_round">Year-round</option>
      <option value="winter">Winter</option>
      <option value="spring">Spring</option>
      <option value="summer">Summer</option>
      <option value="fall">Fall</option>
    </select>
  </label>

  <fieldset className="space-y-2">
    <legend className="font-medium">Publishing platforms</legend>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="instagram"
        defaultChecked
      />
      Instagram
    </label>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="facebook"
        defaultChecked
      />
      Facebook
    </label>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="tiktok"
      />
      TikTok
    </label>
  </fieldset>

  <label className="block">
    Media format
    <select
      className={input}
      name="media_format"
      defaultValue="single_image"
    >
      <option value="single_image">Single image</option>
      <option value="carousel">Image carousel</option>
      <option value="short_video">Short video / Reel</option>
    </select>
  </label>

  <label className="block">
    Media brief
    <textarea
      className={input}
      name="media_brief"
      placeholder="Describe the image or video needed for this post"
      rows={3}
    />
  </label>

  <input
    type="hidden"
    name="channel"
    value="instagram"
  />

  <input className={input} name="objective" placeholder="Objective" />
  <input className={input} name="audience" placeholder="Audience" />

  <textarea
    className={input}
    name="content_draft"
    placeholder="Draft content"
    rows={5}
  />

  <input
    className={input}
    name="call_to_action"
    placeholder="Call to action"
  />

  <label className="flex items-center gap-2">
    <input type="checkbox" name="active" defaultChecked />
    Active
  </label>

  <button className={button}>Create template</button>
</form>

  <div className="space-y-4">
    {(templates.data ?? []).map((t) => (
      <details key={t.id} className="border rounded p-3">
        <summary className="cursor-pointer">
          {t.title} · {t.active ? "Active" : "Inactive"}
          {" · "}
          {t.content_type ?? "engagement"}
          {" · "}
          {t.season ?? "year_round"}
        </summary>

        
<form
  action={savePlaybookTemplate}
  className="space-y-2 mt-3"
>
  <input type="hidden" name="id" value={t.id} />

  <input
    className={input}
    name="title"
    defaultValue={t.title}
    required
  />

  <label className="block">
    Content type
    <select
      className={input}
      name="content_type"
      defaultValue={t.content_type ?? "engagement"}
    >
      <option value="education">Education</option>
      <option value="service">Service spotlight</option>
      <option value="skin_discovery">Skin Discovery</option>
      <option value="engagement">Engagement / Skincare tip</option>
    </select>
  </label>

  <label className="block">
    Season
    <select
      className={input}
      name="season"
      defaultValue={t.season ?? "year_round"}
    >
      <option value="year_round">Year-round</option>
      <option value="winter">Winter</option>
      <option value="spring">Spring</option>
      <option value="summer">Summer</option>
      <option value="fall">Fall</option>
    </select>
  </label>

  <fieldset className="space-y-2">
    <legend className="font-medium">
      Publishing platforms
    </legend>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="instagram"
        defaultChecked={
          (t.platforms ?? ["instagram", "facebook"])
            .includes("instagram")
        }
      />
      Instagram
    </label>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="facebook"
        defaultChecked={
          (t.platforms ?? ["instagram", "facebook"])
            .includes("facebook")
        }
      />
      Facebook
    </label>

    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        name="platforms"
        value="tiktok"
        defaultChecked={
          (t.platforms ?? ["instagram", "facebook"])
            .includes("tiktok")
        }
      />
      TikTok
    </label>
  </fieldset>

  <label className="block">
    Media format
    <select
      className={input}
      name="media_format"
      defaultValue={t.media_format ?? "single_image"}
    >
      <option value="single_image">Single image</option>
      <option value="carousel">Image carousel</option>
      <option value="short_video">Short video / Reel</option>
    </select>
  </label>

  <label className="block">
    Media brief
    <textarea
      className={input}
      name="media_brief"
      defaultValue={t.media_brief ?? ""}
      placeholder="Describe the image or video needed"
      rows={3}
    />
  </label>

  <input
    className={input}
    name="objective"
    defaultValue={t.objective}
  />

  <input
    className={input}
    name="audience"
    defaultValue={t.audience}
  />

  <textarea
    className={input}
    name="content_draft"
    defaultValue={t.content_draft}
    rows={5}
  />

  <input
    className={input}
    name="call_to_action"
    defaultValue={t.call_to_action}
  />

  <label className="flex items-center gap-2">
    <input
      type="checkbox"
      name="active"
      defaultChecked={t.active}
    />
    Active
  </label>

  <button className={button}>Save template</button>
</form>

        <p className="text-sm mt-2">
          Draft: {t.content_draft}
        </p>
      </details>
    ))}
  </div>
</section>

   <section className={panel}><h2 className="text-xl font-semibold">Campaign briefs</h2><p className="text-sm">Add a goal, offer, message, audience and channels to an existing campaign.</p>{(campaigns.data??[]).map(c=>{const b=(briefs.data??[]).find(x=>x.campaign_id===c.id);return <details key={c.id} className="border rounded p-3"><summary className="cursor-pointer">{c.name}</summary><form action={saveCampaignBrief} className="space-y-2 mt-3"><input type="hidden" name="campaign_id" value={c.id}/>{(['goal','target_audience','offer','key_message','channels'] as const).map(field=><label key={field} className="block">{field.replace(/_/g,' ')}<textarea className={input} name={field} defaultValue={b?.[field]??''}/></label>)}<button className={button}>Save brief</button></form></details>})}</section>
   <section className={panel}><h2 className="text-xl font-semibold">Assign marketing task</h2><form action={createMarketingTask} className="space-y-3"><input className={input} name="title" placeholder="Task title" required/><textarea className={input} name="instructions" placeholder="Instructions" rows={4}/><select className={input} name="assigned_to" required><option value="">Choose employee</option>{people.map(e=><option key={e.id} value={e.id}>{names.get(e.id)}</option>)}</select><input className={input} type="date" name="due_date"/><select className={input} name="campaign_id"><option value="">No campaign</option>{(campaigns.data??[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className={button}>Assign task</button></form></section>
   <section className={panel}><h2 className="text-xl font-semibold">Team task overview</h2><ul className="divide-y">{(tasks.data??[]).map(t=><li key={t.id} className="py-2"><b>{t.title}</b> · {t.status}<p className="text-sm">Assigned to {names.get(t.assigned_to)??'Employee'} · Due {t.due_date??'not set'}</p>{t.deliverable_url&&<a className="underline" href={t.deliverable_url} target="_blank" rel="noopener noreferrer">Deliverable</a>}</li>)}</ul><Link className="underline" href="/fresh-desk/my-tasks">Review submissions in My Tasks →</Link></section>
   <section className={panel}><h2 className="text-xl font-semibold">Failed email notifications</h2>{(notifications.data??[]).length===0?<p>No failed notifications.</p>:(notifications.data??[]).map(n=><form key={n.id} action={retryTaskEmail} className="border-b py-2 space-y-1"><input type="hidden" name="id" value={n.id}/><p>{n.event_type} · {n.recipient_email}</p><p className="text-sm">{n.error_message}</p><button className={button}>Retry</button></form>)}</section>
  </div>
 </main>;
}
