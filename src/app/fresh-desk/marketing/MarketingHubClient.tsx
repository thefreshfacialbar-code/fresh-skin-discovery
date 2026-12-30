"use client";
import { useMemo, useState, useTransition } from "react";
import type { MarketingActivity, MarketingCampaign } from "@/lib/marketingHub";
import { makeTrackingUrl } from "@/lib/marketingHub";
import { deleteActivity, saveActivity, saveCampaign } from "./actions";

type CalendarEvent = { id: string; title: string; event_date: string; event_type: string; description: string; repeat_annually: boolean };
type CalendarTask = { id: string; title: string; due_date: string | null; status: string };
type CalendarSuggestion = { id: string; title: string; suggested_date: string; status: string };
type Props = { campaigns: MarketingCampaign[]; activities: MarketingActivity[]; events: CalendarEvent[]; tasks: CalendarTask[]; suggestions: CalendarSuggestion[] };
const input = "w-full rounded-lg border border-[#DAD6DB] bg-white px-3 py-2 text-sm";
const button = "rounded-full bg-[#6D617C] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50";
const statuses = ["idea","planned","scheduled","published","completed","cancelled"];
function today() { return new Date().toLocaleDateString("en-CA"); }
export default function MarketingHubClient({campaigns,activities,events,tasks,suggestions}: Props) {
  const [tab,setTab] = useState<"calendar"|"campaigns"|"activities">("calendar");
  const [month,setMonth] = useState(today().slice(0,7));
  const [editingCampaign,setEditingCampaign] = useState<MarketingCampaign | null>(null);
  const [editingActivity,setEditingActivity] = useState<MarketingActivity | null>(null);
  const [selectedCampaign,setSelectedCampaign] = useState("");
  const [destination,setDestination] = useState("https://thefreshfacialbar.com");
  const [source,setSource] = useState("instagram");
  const [medium,setMedium] = useState("social");
  const [campaignName,setCampaignName] = useState("");
  const [content,setContent] = useState("");
  const [pending,startTransition] = useTransition();
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  const url = useMemo(() => {
    try { return makeTrackingUrl(destination,{source,medium,campaign:campaignName,content}); }
    catch { return ""; }
  },[destination,source,medium,campaignName,content]);
  function submit(action:(form:FormData)=>Promise<void>, form:FormData, onSuccess?:()=>void) {
    setError("");setSuccess("");
    startTransition(async()=>{try{await action(form);setSuccess("Saved successfully.");onSuccess?.();}
      catch(e){setError(e instanceof Error?e.message:"Unable to save.");}});
  }
  const [y,m]=month.split("-").map(Number);
  const startDay=new Date(y,m-1,1).getDay();
  const numberDays=new Date(y,m,0).getDate();
  const monthActivities=activities.filter(a=>a.scheduled_date.startsWith(month));
  const monthEvents = events.flatMap(e => {
    if (!e.repeat_annually) return e.event_date.startsWith(month) ? [{...e, displayDate:e.event_date}] : [];
    const day = e.event_date.slice(5);
    const displayDate = `${month.slice(0,4)}-${day}`;
    const valid = !Number.isNaN(Date.parse(`${displayDate}T12:00:00Z`)) &&
      new Date(`${displayDate}T12:00:00Z`).toISOString().slice(0,10) === displayDate;
    return valid && displayDate >= e.event_date ? [{...e, displayDate}] : [];
  });
  const monthTasks = tasks.filter(t => t.due_date?.startsWith(month));
  const monthSuggestions = suggestions.filter(s => s.status === "pending" && s.suggested_date.startsWith(month));
  const campaignLabel=(id:string|null)=>campaigns.find(c=>c.id===id)?.name || "No campaign";
  return <div className="mt-8 space-y-7">
    <div className="grid gap-4 sm:grid-cols-3">
      {[["Campaigns",campaigns.length],["Planned activities",activities.filter(a=>["idea","planned","scheduled"].includes(a.status)).length],["Published / completed",activities.filter(a=>["published","completed"].includes(a.status)).length]].map(([label,count])=>
        <div key={label} className="rounded-2xl border border-[#DAD6DB] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#908A9B]">{label}</p>
          <p className="mt-2 text-3xl font-semibold">{count}</p>
        </div>)}
    </div>
    <div className="flex flex-wrap gap-2">
      {(["calendar","campaigns","activities"] as const).map(t=>
        <button key={t} onClick={()=>setTab(t)} className={`rounded-full border px-5 py-2 text-sm font-semibold capitalize ${tab===t?"bg-[#6D617C] text-white":"bg-white text-[#5A5553]"}`}>{t}</button>)}
    </div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {success && <p role="status" className="text-sm text-green-700">{success}</p>}
    {tab==="calendar" && <section className="rounded-2xl border border-[#DAD6DB] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl" style={{fontFamily:"Georgia, serif"}}>Marketing Calendar</h2>
        <input aria-label="Calendar month" className={input+" max-w-44"} type="month" value={month} onChange={e=>setMonth(e.target.value)}/>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#5A5553]">
        <span>🟣 Activities</span><span>🟠 Holidays & events</span><span>🔵 Task deadlines</span><span>🟢 Pending ideas</span>
      </div>
      <div className="mt-5 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#908A9B]">
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><div key={d}>{d}</div>)}
        {Array.from({length:startDay},(_,i)=><div key={"empty"+i}/>)}
        {Array.from({length:numberDays},(_,i)=>{
          const date=`${month}-${String(i+1).padStart(2,"0")}`;
          const items=monthActivities.filter(a=>a.scheduled_date===date);
          const dayEvents=monthEvents.filter(e=>e.displayDate===date);
          const dayTasks=monthTasks.filter(t=>t.due_date===date);
          const daySuggestions=monthSuggestions.filter(s=>s.suggested_date===date);
          return <div key={date} className="min-h-24 rounded-lg border border-[#E6E0E3] p-1 text-left sm:p-2">
            <p className="text-xs font-semibold">{i+1}</p>
            {items.map(a=><button key={a.id} title={`${a.title} — ${a.channel} (${a.status})`}
              onClick={()=>{setEditingActivity(a);setTab("activities");}}
              className="mt-1 block w-full truncate rounded bg-[#EEEAF3] px-1 py-1 text-left text-xs text-[#4E425E]">{a.title}</button>)}
            {dayEvents.map(e=><a key={`event-${e.id}`} href="/fresh-desk/marketing/phase3"
              title={`${e.title} — ${e.event_type}${e.description ? `: ${e.description}` : ""}${e.repeat_annually ? " (annual)" : ""}`}
              className="mt-1 block w-full truncate rounded bg-amber-100 px-1 py-1 text-left text-xs text-amber-900">{e.title}</a>)}
            {dayTasks.map(t=><a key={`task-${t.id}`} href={`/fresh-desk/my-tasks?task=${encodeURIComponent(t.id)}`}
              title={`${t.title} — ${t.status}`} className="mt-1 block w-full truncate rounded bg-sky-100 px-1 py-1 text-left text-xs text-sky-900">{t.title}</a>)}
            {daySuggestions.map(s=><a key={`idea-${s.id}`} href="/fresh-desk/marketing/planner"
              title={`${s.title} — pending suggestion`} className="mt-1 block w-full truncate rounded bg-emerald-100 px-1 py-1 text-left text-xs text-emerald-900">{s.title}</a>)}
          </div>;
        })}
      </div>
      <p className="mt-4 text-sm text-[#5A5553]">Select an activity to edit it. Other entries link to their respective planning or task pages.</p>
    </section>}
    {tab==="campaigns" && <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
        <h2 className="text-xl font-semibold">{editingCampaign?"Edit campaign":"New campaign"}</h2>
        <form key={editingCampaign?.id || "new"} className="mt-4 space-y-3" action={form=>submit(saveCampaign,form,()=>setEditingCampaign(null))}>
          {editingCampaign && <input type="hidden" name="id" value={editingCampaign.id}/>}
          <label className="block text-sm">Campaign name<input className={input} name="name" required maxLength={160} defaultValue={editingCampaign?.name || ""}/></label>
          <label className="block text-sm">Objective<input className={input} name="objective" defaultValue={editingCampaign?.objective || ""}/></label>
          <label className="block text-sm">Status<select className={input} name="status" defaultValue={editingCampaign?.status || "draft"}>{["draft","planned","active","completed","archived"].map(s=><option key={s}>{s}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Start date<input className={input} type="date" name="start_date" defaultValue={editingCampaign?.start_date || ""}/></label>
            <label className="text-sm">End date<input className={input} type="date" name="end_date" defaultValue={editingCampaign?.end_date || ""}/></label>
          </div>
          <label className="block text-sm">Notes<textarea className={input} name="notes" rows={3} defaultValue={editingCampaign?.notes || ""}/></label>
          <div className="flex gap-3"><button disabled={pending} className={button}>Save campaign</button>
            {editingCampaign && <button type="button" onClick={()=>setEditingCampaign(null)} className="text-sm underline">Cancel edit</button>}</div>
        </form>
      </section>
      <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
        <h2 className="text-xl font-semibold">Campaigns</h2>
        <div className="mt-4 divide-y">{campaigns.map(c=><div key={c.id} className="flex items-center justify-between gap-3 py-3">
          <div><p className="font-semibold">{c.name}</p><p className="text-xs text-[#908A9B]">{c.status} · {c.start_date || "No start date"}</p></div>
          <button className="text-sm font-semibold text-[#6D617C] underline" onClick={()=>setEditingCampaign(c)}>Edit</button>
        </div>)}{campaigns.length===0 && <p className="text-sm text-[#5A5553]">No campaigns yet.</p>}</div>
      </section>
    </div>}
    {tab==="activities" && <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
        <h2 className="text-xl font-semibold">{editingActivity?"Edit activity":"Schedule an activity"}</h2>
        <form key={editingActivity?.id || "new"} className="mt-4 space-y-3" action={form=>submit(saveActivity,form,()=>setEditingActivity(null))}>
          {editingActivity && <input type="hidden" name="id" value={editingActivity.id}/>}
          <label className="block text-sm">Title<input className={input} name="title" maxLength={160} required defaultValue={editingActivity?.title || ""}/></label>
          <label className="block text-sm">Campaign<select className={input} name="campaign_id" defaultValue={editingActivity?.campaign_id || ""}>
            <option value="">No campaign</option>{campaigns.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Date<input className={input} type="date" name="scheduled_date" required defaultValue={editingActivity?.scheduled_date || today()}/></label>
            <label className="text-sm">Channel<select className={input} name="channel" defaultValue={editingActivity?.channel || "instagram"}>
              {["instagram","facebook","email","google","other"].map(c=><option key={c}>{c}</option>)}</select></label>
          </div>
          <label className="block text-sm">Status<select className={input} name="status" defaultValue={editingActivity?.status || "planned"}>
            {statuses.map(s=><option key={s}>{s}</option>)}</select></label>
          <label className="block text-sm">Destination URL<input className={input} name="destination_url" type="url" placeholder="https://thefreshfacialbar.com" defaultValue={editingActivity?.destination_url || ""}/></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">UTM source<input className={input} name="utm_source" placeholder="instagram" defaultValue={editingActivity?.utm_source || ""}/></label>
            <label className="text-sm">UTM medium<input className={input} name="utm_medium" placeholder="social" defaultValue={editingActivity?.utm_medium || ""}/></label>
          </div>
          <label className="block text-sm">UTM campaign<input className={input} name="utm_campaign" placeholder="january_skin_refresh" defaultValue={editingActivity?.utm_campaign || ""}/></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">UTM content<input className={input} name="utm_content" placeholder="feed_post" defaultValue={editingActivity?.utm_content || ""}/></label>
            <label className="text-sm">UTM term<input className={input} name="utm_term" defaultValue={editingActivity?.utm_term || ""}/></label>
          </div>
          <label className="block text-sm">Notes<textarea className={input} name="notes" rows={2} defaultValue={editingActivity?.notes || ""}/></label>
          <div className="flex gap-3"><button className={button} disabled={pending}>Save activity</button>
            {editingActivity && <button type="button" className="text-sm underline" onClick={()=>setEditingActivity(null)}>Cancel edit</button>}</div>
        </form>
      </section>
      <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
        <h2 className="text-xl font-semibold">Scheduled activities</h2>
        <div className="mt-4 max-h-[750px] divide-y overflow-auto">{activities.map(a=><div key={a.id} className="py-3">
          <div className="flex justify-between gap-2"><div><p className="font-semibold">{a.title}</p>
            <p className="text-xs text-[#908A9B]">{a.scheduled_date} · {a.channel} · {a.status}</p>
            <p className="text-xs text-[#5A5553]">{campaignLabel(a.campaign_id)}</p></div>
            <button className="text-sm text-[#6D617C] underline" onClick={()=>setEditingActivity(a)}>Edit</button></div>
          {a.tracking_url && <div className="mt-2 flex items-center gap-2">
            <input aria-label="Tracking URL" className={input} readOnly value={a.tracking_url}/>
            <button className="text-sm font-semibold text-[#6D617C]" onClick={()=>navigator.clipboard.writeText(a.tracking_url!)}>Copy</button></div>}
          <button className="mt-2 text-xs text-red-700 underline" disabled={pending} onClick={()=>{
            if(!window.confirm("Delete this activity?"))return;
            const form=new FormData();form.set("id",a.id);submit(deleteActivity,form);
          }}>Delete</button>
        </div>)}{activities.length===0 && <p className="text-sm text-[#5A5553]">No activities yet.</p>}</div>
      </section>
    </div>}
    <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
      <h2 className="text-xl font-semibold">Quick UTM Link Builder</h2>
      <p className="mt-1 text-sm text-[#5A5553]">Preview and copy a link. Save it as an activity to retain it in Fresh Desk.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Destination URL<input className={input} value={destination} onChange={e=>setDestination(e.target.value)}/></label>
        <label className="text-sm">Campaign name<input className={input} value={campaignName} onChange={e=>setCampaignName(e.target.value)}/></label>
        <label className="text-sm">Source<input className={input} value={source} onChange={e=>setSource(e.target.value)}/></label>
        <label className="text-sm">Medium<input className={input} value={medium} onChange={e=>setMedium(e.target.value)}/></label>
        <label className="text-sm">Content (optional)<input className={input} value={content} onChange={e=>setContent(e.target.value)}/></label>
      </div>
      <div className="mt-4 break-all rounded-lg bg-[#FAF7F1] p-3 text-sm">{url || "Enter a valid URL and UTM fields."}</div>
      <button className={button+" mt-3"} disabled={!url} onClick={()=>navigator.clipboard.writeText(url)}>Copy tracking URL</button>
    </section>
  </div>;
}
