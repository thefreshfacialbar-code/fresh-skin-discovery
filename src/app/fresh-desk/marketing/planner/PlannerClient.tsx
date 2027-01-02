"use client";
import {useState,useTransition} from "react";
import {generatePlan,updateSuggestion} from "./actions";

type Suggestion = {
  id: string;
  batch_id: string;
  suggested_date: string;
  title: string;
  channel: string;
  campaign_name: string;
  objective: string;
  audience: string;
  content_draft: string;
  call_to_action: string;
  destination_url: string | null;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  status: string;
  activity_id: string | null;

  // Publishing platforms
  platforms: string[];

  // Media planning
  media_format: string;
  media_brief: string;
  media_url: string | null;

  // Platform-specific captions
  instagram_caption: string | null;
  facebook_caption: string | null;
  tiktok_caption: string | null;
};

const field="w-full rounded-lg border border-[#DAD6DB] bg-white px-3 py-2 text-sm";
const btn="rounded-full bg-[#6D617C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
function localToday(){const now=new Date();const y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,"0"),d=String(now.getDate()).padStart(2,"0");return `${y}-${m}-${d}`;}
export default function PlannerClient({suggestions}: {suggestions:Suggestion[]}){
 const [pending,startTransition]=useTransition();
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [selectedBatch,setSelectedBatch]=useState(suggestions[0]?.batch_id??"");
 const [expanded,setExpanded]=useState<string|null>(null);
 const batches=Array.from(new Set(suggestions.map(s=>s.batch_id)));
 const selected=suggestions.filter(s=>s.batch_id===(selectedBatch||batches[0]));
 function run(action:(form:FormData)=>Promise<void>,form:FormData,done?:()=>void){
  setError("");setMessage("");
  startTransition(async()=>{try{await action(form);setMessage("Changes saved.");done?.();}
    catch(e){setError(e instanceof Error?e.message:"Something went wrong.");}});
 }
 return <div className="mt-8 space-y-6">
  <section className="rounded-2xl border border-[#DAD6DB] bg-white p-6">
   <h2 className="text-xl font-semibold">Generate a 30-day plan</h2>
   <p className="mt-2 text-sm text-[#5A5553]">Creates 12 editable suggestions over four weeks, scheduled Monday, Wednesday, and Friday. Nothing is added to your calendar until approved.</p>
   <form className="mt-4 flex flex-wrap items-end gap-3" action={form=>run(generatePlan,form)}>
    <label className="text-sm">Start date<input className={field} name="start_date" type="date" required defaultValue={localToday()}/></label>
    <button className={btn} disabled={pending}>Generate suggestions</button>
   </form>
  </section>
  {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  {message&&<p role="status" className="text-sm text-green-700">{message}</p>}
  {batches.length>0&&<label className="block text-sm">Planning batch
    <select className={field+" mt-1 max-w-xl"} value={batches.includes(selectedBatch)?selectedBatch:batches[0]} onChange={e=>setSelectedBatch(e.target.value)}>
     {batches.map((b,i)=><option key={b} value={b}>Plan {batches.length-i} · {suggestions.find(s=>s.batch_id===b)?.suggested_date}</option>)}
    </select></label>}
  <div className="grid gap-4">{selected.map(s=><section key={s.id} className="rounded-2xl border border-[#DAD6DB] bg-white p-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
<p className="text-xs font-semibold uppercase tracking-wider text-[#908A9B]">
  {s.suggested_date} ·{" "}
  {(s.platforms?.length
    ? s.platforms
    : [s.channel]
  )
    .map((platform) =>
      platform === "tiktok"
        ? "TikTok"
        : platform.charAt(0).toUpperCase() +
          platform.slice(1)
    )
    .join(" + ")}{" "}
  · {s.status}
</p>

     <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
     <p className="mt-1 text-sm text-[#5A5553]">{s.objective} · {s.audience}</p></div>
    {s.status==="pending"&&<button className="text-sm font-semibold text-[#6D617C] underline" onClick={()=>setExpanded(expanded===s.id?null:s.id)}>{expanded===s.id?"Close editor":"Review / edit"}</button>}
   </div>
   <p className="mt-3 whitespace-pre-wrap text-sm text-[#5A5553]">{s.content_draft}</p>
   {s.status==="approved"&&<p className="mt-3 text-sm text-green-700">Added to the Marketing Hub calendar.</p>}
   {s.status==="pending"&&<form key={s.id} className="mt-4 space-y-3" action={form=>run(updateSuggestion,form,()=>setExpanded(null))}>
    <input type="hidden" name="id" value={s.id}/>
    <input type="hidden" name="action" id={`action-${s.id}`} value="save"/>
    <div className={expanded===s.id?"grid gap-3 sm:grid-cols-2":"hidden"}>
     {([["title","Activity title"],["suggested_date","Scheduled date"],["campaign_name","Campaign name"],["objective","Objective"],["audience","Audience"],["call_to_action","Call to action"],["destination_url","Destination URL"],["utm_source","UTM source"],["utm_medium","UTM medium"],["utm_campaign","UTM campaign"],["utm_content","UTM content"]] as const).map(([name,label])=>
      <label key={name} className="text-sm">{label}<input className={field} name={name} type={name==="suggested_date"?"date":"text"} required={["title","suggested_date","campaign_name"].includes(name)} defaultValue={String(s[name]??"")}/></label>)}
     <label className="text-sm">Channel<select className={field} name="channel" defaultValue={s.channel}>
      {["email","instagram","facebook","other"].map(c=><option key={c}>{c}</option>)}</select></label>
     <label className="sm:col-span-2 text-sm">Content draft<textarea className={field} rows={5} name="content_draft" defaultValue={s.content_draft}/></label>
    
<fieldset className="sm:col-span-2 space-y-2">
  <legend className="text-sm font-semibold">
    Publishing platforms
  </legend>

  {(["instagram", "facebook", "tiktok"] as const).map(
    (platform) => (
      <label
        key={platform}
        className="flex items-center gap-2 text-sm"
      >
        <input
          type="checkbox"
          name="platforms"
          value={platform}
          defaultChecked={
            (s.platforms ?? ["instagram", "facebook"])
              .includes(platform)
          }
        />
        {platform === "tiktok"
          ? "TikTok"
          : platform.charAt(0).toUpperCase() +
            platform.slice(1)}
      </label>
    ),
  )}
</fieldset>

<label className="text-sm">
  Media format
  <select
    className={field}
    name="media_format"
    defaultValue={s.media_format ?? "single_image"}
  >
    <option value="single_image">Single image</option>
    <option value="carousel">Image carousel</option>
    <option value="short_video">Short video / Reel</option>
  </select>
</label>

<label className="text-sm">
  Approved media URL
  <input
    className={field}
    name="media_url"
    type="url"
    placeholder="https://..."
    defaultValue={s.media_url ?? ""}
  />
</label>

<label className="sm:col-span-2 text-sm">
  Media brief
  <textarea
    className={field}
    name="media_brief"
    rows={3}
    defaultValue={s.media_brief ?? ""}
    placeholder="Describe the image or video needed"
  />
</label>

{([
  ["instagram_caption", "Instagram caption"],
  ["facebook_caption", "Facebook caption"],
  ["tiktok_caption", "TikTok caption"],
] as const).map(([name, label]) => (
  <label key={name} className="sm:col-span-2 text-sm">
    {label}
    <textarea
      className={field}
      name={name}
      rows={3}
      defaultValue={s[name] ?? ""}
    />
  </label>
))}

    </div>
    {expanded!==s.id&&<>
     {(["title","suggested_date","campaign_name","objective","audience","call_to_action","destination_url","utm_source","utm_medium","utm_campaign","utm_content","content_draft"] as const).map(k=><input key={k} type="hidden" name={k} value={s[k]??""}/>)}
     <input type="hidden" name="channel" value={s.channel}/>
    </>}
    <div className="flex flex-wrap gap-2">
     <button className={btn} disabled={pending} formAction={form=>{form.set("action","approve");run(updateSuggestion,form,()=>setExpanded(null));}}>Approve & add to calendar</button>
     {expanded===s.id&&<button className="rounded-full border border-[#DAD6DB] px-4 py-2 text-sm" disabled={pending} formAction={form=>{form.set("action","save");run(updateSuggestion,form);}}>Save edits</button>}
     <button className="rounded-full border border-[#DAD6DB] px-4 py-2 text-sm text-red-700" disabled={pending} formAction={form=>{form.set("action","dismiss");run(updateSuggestion,form,()=>setExpanded(null));}}>Dismiss</button>
    </div>
   </form>}
  </section>)}
   {selected.length===0&&<p className="text-sm text-[#5A5553]">Generate your first plan to see suggestions here.</p>}
  </div>
 </div>;
}
