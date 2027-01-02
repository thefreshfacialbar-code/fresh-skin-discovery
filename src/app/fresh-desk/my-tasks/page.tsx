import Link from 'next/link';
import {redirect} from 'next/navigation';
import {requireFreshDeskEmployee} from '@/lib/requireFreshDeskEmployee';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {updateMarketingTask} from '@/app/fresh-desk/marketing/planning/actions';
const input='border rounded p-2 w-full';const button='rounded bg-[#6D617C] text-white px-4 py-2';
export default async function MyTasks(){
 const session=await requireFreshDeskEmployee();if(!session)redirect('/fresh-desk/login');
 const user=session.employee;
 // Business scope AND (assigned to me OR requested by me); no visibility into other employees' tasks.
 const {data:tasks,error}=await supabaseAdmin.from('marketing_tasks').select('*').eq('business_id',user.business_id).or(`assigned_to.eq.${user.id},requested_by.eq.${user.id}`).order('created_at',{ascending:false});
 const ids=(tasks??[]).map(t=>t.id);
 const history=ids.length?await supabaseAdmin.from('marketing_task_history').select('task_id,action,comment,created_at').eq('business_id',user.business_id).in('task_id',ids).order('created_at',{ascending:false}):{data:[]};
 return <main className="min-h-screen bg-[#FAF7F1] text-[#302C2A] p-5 md:p-9 space-y-5"><Link className="underline" href="/fresh-desk">← Fresh Desk</Link><h1 className="text-3xl font-semibold">My Marketing Tasks</h1>{user.role==='owner_admin'&&<Link className="underline" href="/fresh-desk/marketing/planning">Marketing Planning Workspace →</Link>}{error&&<p className="text-red-700">{error.message}</p>}
 {(tasks??[]).length===0?<p>No assigned or requested tasks yet.</p>:(tasks??[]).map(t=>{
 const assigned=t.assigned_to===user.id;const requestor=t.requested_by===user.id;
 return <article key={t.id} id={t.id} className="bg-white border rounded-xl p-5 space-y-3"><h2 className="text-xl font-semibold">{t.title}</h2><p><b>Status:</b> {t.status.replace(/_/g,' ')} · <b>Due:</b> {t.due_date??'Not set'}</p><p className="whitespace-pre-wrap">{t.instructions}</p>
 {t.deliverable_notes&&<p className="whitespace-pre-wrap"><b>Submitted notes:</b> {t.deliverable_notes}</p>}{t.deliverable_url&&<a href={t.deliverable_url} target="_blank" rel="noopener noreferrer" className="underline">Open submitted deliverable</a>}{t.review_notes&&<p className="whitespace-pre-wrap"><b>Review notes:</b> {t.review_notes}</p>}
 {assigned&&['assigned','changes_requested'].includes(t.status)&&<form action={updateMarketingTask}><input type="hidden" name="task_id" value={t.id}/><input type="hidden" name="action" value="start"/><button className={button}>Start work</button></form>}
 {assigned&&['assigned','in_progress','changes_requested'].includes(t.status)&&<form action={updateMarketingTask} className="space-y-2"><input type="hidden" name="task_id" value={t.id}/><input type="hidden" name="action" value="submit"/><label className="block">Deliverable URL<input className={input} name="deliverable_url" type="url" defaultValue={t.deliverable_url??''} placeholder="https://..."/></label><label className="block">Submission notes<textarea className={input} name="deliverable_notes" rows={3} defaultValue={t.deliverable_notes??''}/></label><button className={button}>Submit for review</button></form>}
 {requestor&&t.status==='submitted'&&<form action={updateMarketingTask} className="space-y-2"><input type="hidden" name="task_id" value={t.id}/><label className="block">Review comments<textarea className={input} name="review_notes" rows={3} defaultValue={t.review_notes??''}/></label><div className="flex gap-3"><button className={button} name="action" value="approve">Approve & close</button><button className="rounded border px-4 py-2" name="action" value="changes">Request changes</button></div></form>}
 <details><summary className="cursor-pointer">Task history</summary><ul className="text-sm space-y-1 mt-2">{(history.data??[]).filter(h=>h.task_id===t.id).map((h,i)=><li key={i}>{new Date(h.created_at).toLocaleString('en-US')} · {h.action} {h.comment&&`— ${h.comment}`}</li>)}</ul></details>
 </article>})}</main>;
}
