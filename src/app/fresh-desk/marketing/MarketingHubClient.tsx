"use client";
import { useMemo, useState, useTransition } from "react";
import type { MarketingActivity, MarketingCampaign } from "@/lib/marketingHub";
import { makeTrackingUrl } from "@/lib/marketingHub";
import {
  deleteActivity,
  saveActivity,
  saveCampaign,
  markActivityPublished,
} from "./actions";

type CalendarEvent = { id: string; title: string; event_date: string; event_type: string; description: string; repeat_annually: boolean };
type CalendarTask = { id: string; title: string; due_date: string | null; status: string };
type CalendarSuggestion = { id: string; title: string; suggested_date: string; status: string };
export type ActivityPublication = {
  id: string;
  activity_id: string;
  platform: "instagram" | "facebook" | "tiktok";
  status: "pending" | "published" | "failed";
  publishing_method: "manual" | "automatic";
  published_at: string | null;
  published_url: string | null;
};
type Props = {
  campaigns: MarketingCampaign[];
  activities: MarketingActivity[];
  events: CalendarEvent[];
  tasks: CalendarTask[];
  suggestions: CalendarSuggestion[];
  publications: ActivityPublication[];
};
const input = "w-full rounded-lg border border-[#DAD6DB] bg-white px-3 py-2 text-sm";
const button = "rounded-full bg-[#6D617C] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50";
const statuses = ["idea","planned","scheduled","published","completed","cancelled"];
function today() { return new Date().toLocaleDateString("en-CA"); }
export default function MarketingHubClient({
  campaigns,
  activities,
  events,
  tasks,
  suggestions,
  publications,
}: Props) {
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
  const publicationProgress = (activity: MarketingActivity) => {
    const platforms = activity.platforms ?? [];
    const published = platforms.filter(platform =>
      publications.some(p =>
        p.activity_id === activity.id &&
        p.platform === platform &&
        p.status === "published"
      )
    ).length;
    return { published, total: platforms.length };
  };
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
            {items.map(a => {
  const { published, total } = publicationProgress(a);
  const readiness =
    a.content_status === "ready_to_publish"
      ? "Ready to publish"
      : a.content_status === "in_review"
        ? "In review"
        : "Needs content";

  return (
    <button
      key={a.id}
      type="button"
      title={`${a.title} — ${readiness}; ${total ? `${published} of ${total} published` : "No social platforms"} (${a.status})`}
      onClick={() => {
        setEditingActivity(a);
        setTab("activities");
      }}
      className="mt-1 block w-full rounded bg-[#EEEAF3] px-1 py-1 text-left text-xs text-[#4E425E]"
    >
 <span className="block truncate font-semibold">
  {a.title}
</span>
<span className="mt-0.5 block truncate text-[10px] font-medium opacity-80">
  {total > 0 && published > 0
    ? `${published} of ${total} published`
    : readiness}
</span>
      
    </button>
  );
})}
            {dayEvents.map(e=><a key={`event-${e.id}`} href="/fresh-desk/marketing/planning"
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
          <fieldset className="rounded-lg border border-[#DAD6DB] p-3">
  <legend className="px-1 text-sm font-semibold">
    Publishing platforms
  </legend>

  <input type="hidden" name="platforms_present" value="1" />

  <div className="flex flex-wrap gap-4">
    {(["instagram", "facebook", "tiktok"] as const).map(platform => (
      <label key={platform} className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="platforms"
          value={platform}
          defaultChecked={
            (editingActivity?.platforms ?? ["instagram", "facebook"])
              .includes(platform)
          }
        />
        {platform.charAt(0).toUpperCase() + platform.slice(1)}
      </label>
    ))}
  </div>
</fieldset>
          <label className="block text-sm">Status<select className={input} name="status" defaultValue={editingActivity?.status || "planned"}>
            {statuses.map(s=><option key={s}>{s}</option>)}</select></label>
            <label className="block text-sm">
  Content readiness
  <select
    className={input}
    name="content_status"
    defaultValue={editingActivity?.content_status || "needs_content"}
  >
    <option value="needs_content">Needs content</option>
    <option value="in_review">In review</option>
    <option value="ready_to_publish">Ready to publish</option>
  </select>
</label>
            <div className="space-y-3 rounded-lg border border-[#DAD6DB] p-3">
  <p className="text-sm font-semibold">Creative content</p>

  <label className="block text-sm">
    Media format
    <select
      className={input}
      name="media_format"
      defaultValue={editingActivity?.media_format || "single_image"}
    >
      <option value="single_image">Single image</option>
      <option value="carousel">Carousel</option>
      <option value="short_video">Short video / Reel</option>
    </select>
  </label>

  <label className="block text-sm">
    Creative brief
    <textarea
      className={input}
      name="media_brief"
      rows={4}
      placeholder="Describe the photo, graphic, carousel, or video needed for this post."
      defaultValue={editingActivity?.media_brief || ""}
    />
  </label>
  <label className="block text-sm">
  Media URL
  <input
    className={input}
    name="media_url"
    type="url"
    placeholder="https://..."
    defaultValue={editingActivity?.media_url || ""}
  />
</label>

<label className="block text-sm">
  Instagram caption
  <textarea
    className={input}
    name="instagram_caption"
    rows={3}
    placeholder="Caption for Instagram..."
    defaultValue={editingActivity?.instagram_caption || ""}
  />
</label>

<label className="block text-sm">
  Facebook caption
  <textarea
    className={input}
    name="facebook_caption"
    rows={3}
    placeholder="Caption for Facebook..."
    defaultValue={editingActivity?.facebook_caption || ""}
  />
</label>

<label className="block text-sm">
  TikTok caption
  <textarea
    className={input}
    name="tiktok_caption"
    rows={3}
    placeholder="Caption for TikTok, if applicable..."
    defaultValue={editingActivity?.tiktok_caption || ""}
  />
</label>
</div>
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
            <p className="text-xs text-[#908A9B]">
  {a.scheduled_date} ·{" "}
  {(a.platforms?.length ? a.platforms : [a.channel])
    .map(platform =>
      platform.charAt(0).toUpperCase() + platform.slice(1)
    )
    .join(" + ")}{" "}
  · {a.status}
</p>
            <p className="text-xs text-[#5A5553]">{campaignLabel(a.campaign_id)}</p></div>
            <p className="mt-1 text-xs font-semibold text-[#6D617C]">
  Content:{" "}
  {a.content_status === "ready_to_publish"
    ? "Ready to publish"
    : a.content_status === "in_review"
      ? "In review"
      : "Needs content"}
</p>
            <button className="text-sm text-[#6D617C] underline" onClick={()=>setEditingActivity(a)}>Edit</button></div>
            <div className="mt-3 space-y-1">
  <p className="text-xs font-semibold text-[#5A5553]">
    Publishing status
    {(() => {
      const { published, total } = publicationProgress(a);
      return total > 0 ? ` · ${published} of ${total} published` : "";
    })()}
  </p>

  {(a.platforms || []).map(platform => {
    const publication = publications.find(
      p => p.activity_id === a.id && p.platform === platform
    );

    return (
  <div
    key={platform}
    className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A5553]"
  >
    <span>
      <span className="font-medium capitalize">{platform}:</span>{" "}
      {publication?.status === "published"
        ? "Published"
        : publication?.status === "failed"
          ? "Failed"
          : "Pending"}
      {publication?.status === "published" && publication.published_at && (
        <span className="ml-1 text-[#908A9B]">
          · {new Date(publication.published_at).toLocaleString()}
        </span>
      )}
      {publication?.status === "published" && publication.published_url && (
        <a
          href={publication.published_url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-2 font-semibold text-[#6D617C] underline"
        >
          View post
        </a>
      )}
    </span>

    {a.content_status === "ready_to_publish" &&
      publication?.status !== "published" && (
        <button
          type="button"
          disabled={pending}
          className="rounded-full border border-[#6D617C] px-3 py-1 font-medium text-[#6D617C] disabled:opacity-50"
          onClick={() => {
            const confirmed = window.confirm(
              `Have you already published "${a.title}" on ${platform}? Fresh Desk will only record the publication; it will not post anything.`
            );

            if (!confirmed) return;

            const publishedUrl = window.prompt(
              `Enter the URL of the published ${platform} post (optional). Leave blank if unavailable:`,
              ""
            );
            if (publishedUrl === null) return;

            const form = new FormData();
            form.set("activity_id", a.id);
            form.set("platform", platform);
            if (publishedUrl.trim()) {
              form.set("published_url", publishedUrl.trim());
            }

            submit(markActivityPublished, form);
          }}
        >
          Mark as published
        </button>
      )}
  </div>
);
  })}
</div>
            <div className="mt-3 space-y-2 text-sm text-[#5A5553]">
  <p>
    <span className="font-semibold">Media format:</span>{" "}
    {(a.media_format || "single_image").replaceAll("_", " ")}
  </p>

  {a.media_brief && (
    <p className="whitespace-pre-wrap">
      <span className="font-semibold">Creative brief:</span>{" "}
      {a.media_brief}
    </p>
  )}

  {a.media_url && (
    <p>
      <span className="font-semibold">Media:</span>{" "}
      <a
        href={a.media_url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#6D617C] underline"
      >
        View asset
      </a>
    </p>
  )}

  {(
    [
      ["Instagram", a.instagram_caption],
      ["Facebook", a.facebook_caption],
      ["TikTok", a.tiktok_caption],
    ] as const
  ).map(([platform, caption]) =>
    caption ? (
      <p key={platform} className="whitespace-pre-wrap">
        <span className="font-semibold">{platform} caption:</span>{" "}
        {caption}
      </p>
    ) : null
  )}
</div>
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
