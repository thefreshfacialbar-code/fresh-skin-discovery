"use server";
import { revalidatePath } from "next/cache";
import { requireFreshDeskOwnerAdmin } from "@/lib/requireFreshDeskEmployee";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { makeTrackingUrl } from "@/lib/marketingHub";

async function businessId() {
  const session = await requireFreshDeskOwnerAdmin();
  if (!session) throw new Error("Not authorized.");
  return session.employee.business_id;
}
function field(form: FormData, key: string) { return String(form.get(key) ?? "").trim(); }
function optional(form: FormData, key: string) { return field(form,key) || null; }
function validateDate(date: string | null) {
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid date.");
  return date;
}
function refresh() { revalidatePath("/fresh-desk/marketing"); }
export async function saveCampaign(form: FormData) {
  const business_id = await businessId();
  const id = optional(form, "id");
  const name = field(form,"name");
  if (!name || name.length > 160) throw new Error("Campaign name must be 1–160 characters.");
  const status = field(form,"status") || "draft";
  if (!["draft","planned","active","completed","archived"].includes(status)) throw new Error("Invalid status.");
  const record = {
    name, objective: optional(form,"objective"), status,
    start_date: validateDate(optional(form,"start_date")),
    end_date: validateDate(optional(form,"end_date")),
    notes: optional(form,"notes"), updated_at: new Date().toISOString(),
  };
  if (id) {
    const {data,error} = await supabaseAdmin.from("marketing_campaigns").update(record)
      .eq("id",id).eq("business_id",business_id).select("id").maybeSingle();
    if(error || !data) throw new Error(error?.message || "Campaign not found.");
  } else {
    const {error} = await supabaseAdmin.from("marketing_campaigns").insert({...record,business_id});
    if(error) throw new Error(error.message);
  }
  refresh();
}
export async function saveActivity(form: FormData) {
  const business_id = await businessId();
  const id = optional(form,"id");
  const campaign_id = optional(form,"campaign_id");
  if(campaign_id) {
    const {data,error} = await supabaseAdmin.from("marketing_campaigns").select("id")
      .eq("id",campaign_id).eq("business_id",business_id).maybeSingle();
    if(error || !data) throw new Error("Invalid campaign.");
  }
  const title = field(form,"title");
  const scheduled_date = validateDate(optional(form,"scheduled_date"));
  if(!title || title.length > 160 || !scheduled_date) throw new Error("Activity title and date are required.");
  const channel = field(form,"channel") || "other";
  const status = field(form,"status") || "planned";
  if(!["email","instagram","facebook","google","other"].includes(channel)) throw new Error("Invalid channel.");
  if(!["idea","planned","scheduled","published","completed","cancelled"].includes(status)) throw new Error("Invalid status.");
  const destination_url = optional(form,"destination_url");
  const utm_source = optional(form,"utm_source");
  const utm_medium = optional(form,"utm_medium");
  const utm_campaign = optional(form,"utm_campaign");
  const utm_content = optional(form,"utm_content");
  const utm_term = optional(form,"utm_term");
  const tracking_url = destination_url
    ? makeTrackingUrl(destination_url, {
        source: utm_source || channel, medium: utm_medium || (channel === "email" ? "email" : "social"),
        campaign: utm_campaign || title, content: utm_content || undefined, term: utm_term || undefined,
      })
    : null;
  const record = {
    campaign_id, title, channel, status, scheduled_date, destination_url,
    utm_source: destination_url ? utm_source || channel : null,
    utm_medium: destination_url ? utm_medium || (channel === "email" ? "email" : "social") : null,
    utm_campaign: destination_url ? utm_campaign || title : null,
    utm_content, utm_term, tracking_url, notes: optional(form,"notes"),
    updated_at: new Date().toISOString(),
  };
  if(id) {
    const {data,error} = await supabaseAdmin.from("marketing_activities").update(record)
      .eq("id",id).eq("business_id",business_id).select("id").maybeSingle();
    if(error || !data) throw new Error(error?.message || "Activity not found.");
  } else {
    const {error} = await supabaseAdmin.from("marketing_activities").insert({...record,business_id});
    if(error) throw new Error(error.message);
  }
  refresh();
}
export async function deleteActivity(form: FormData) {
  const business_id = await businessId();
  const id = field(form,"id");
  if(!id) throw new Error("Missing activity.");
  const {error} = await supabaseAdmin.from("marketing_activities").delete()
    .eq("id",id).eq("business_id",business_id);
  if(error) throw new Error(error.message);
  refresh();
}
