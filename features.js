'use strict';
let vezlooChatChannel=null,vezlooNotifyChannel=null,activeChat=null,chatPartner=null;
const waitForVezloo=()=>new Promise(resolve=>{if(window.__vezlooReady){resolve();return;}window.addEventListener('vezloo:ready',()=>resolve(),{once:true});});
const featureEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function initVezlooFeatures(){
 if(!db||!user){document.querySelectorAll('#conversationList,#notificationList,#myDisputes,#verificationHistory,#adminTasks,#adminDisputes,#adminVerifications,#adminRefunds').forEach(e=>e.textContent='Log in to use this feature.');return;}
 if(document.getElementById('conversationList'))await loadConversations();
 if(document.getElementById('notificationList'))await loadNotifications();
 if(document.getElementById('disputeForm')){await loadDisputeOptions();await loadMyDisputes();document.getElementById('disputeForm').addEventListener('submit',submitDispute);}
 if(document.getElementById('verificationForm')){await loadVerificationHistory();document.getElementById('verificationForm').addEventListener('submit',submitVerification);}
 if(document.getElementById('adminTasks'))await loadAdmin();
 if(document.getElementById('paymentHistory'))await loadPaymentHistory();
}
async function loadConversations(){
 const list=document.getElementById('conversationList');let items=[];
 const own=await db.from('tasks').select('id,title,customer_id').eq('customer_id',user.id).order('created_at',{ascending:false});
 if(!own.error&&own.data?.length){const ids=own.data.map(t=>t.id);const ar=await db.from('task_applications').select('task_id,worker_id,status,created_at').in('task_id',ids).order('created_at',{ascending:false});if(!ar.error)for(const a of ar.data||[]){const t=own.data.find(x=>x.id===a.task_id);items.push({task_id:a.task_id,title:t?.title||'Task conversation',partner:a.worker_id,role:'Customer'});}}
 const mine=await db.from('task_applications').select('task_id,status').eq('worker_id',user.id).order('created_at',{ascending:false});
 if(!mine.error&&mine.data?.length){const ids=[...new Set(mine.data.map(a=>a.task_id))];const tr=await db.from('tasks').select('id,title,customer_id').in('id',ids);if(!tr.error)for(const t of tr.data||[])items.push({task_id:t.id,title:t.title,partner:t.customer_id,role:'Worker'});}
 const seen=new Set();items=items.filter(x=>{const k=x.task_id+':'+x.partner;if(seen.has(k))return false;seen.add(k);return true;});
 list.innerHTML=items.length?items.map(x=>'<button class="conversation-item" type="button" data-chat-task="'+featureEsc(x.task_id)+'" data-chat-partner="'+featureEsc(x.partner)+'" data-chat-title="'+featureEsc(x.title)+'"><b>'+featureEsc(x.title)+'</b><small>'+x.role+' · Task conversation</small></button>').join(''):'<p class="muted">No conversations yet. Apply for a task or review applications on your dashboard to start a conversation.';
 list.querySelectorAll('[data-chat-task]').forEach(b=>b.addEventListener('click',()=>openConversation(b.dataset.chatTask,b.dataset.chatPartner,b.dataset.chatTitle)));
 if(!vezlooChatChannel){vezlooChatChannel=db.channel('vezloo-messages-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},p=>{if(activeChat&&p.new.task_id===activeChat)loadChatMessages();}).subscribe();}
}
async function openConversation(taskId,partner,title){
 activeChat=taskId;chatPartner=partner;
 document.getElementById('chatHeading').innerHTML='<h3>'+featureEsc(title)+'</h3><p class="muted">Task conversation · Do not share passwords, OTPs or bank details.</p>';
 document.getElementById('chatForm').hidden=false;await loadChatMessages();
}
async function loadChatMessages(){
 if(!activeChat)return;const box=document.getElementById('chatMessages');box.textContent='Loading messages…';
 const r=await db.from('messages').select('id,sender_id,receiver_id,message_text,created_at').eq('task_id',activeChat).or('sender_id.eq.'+user.id+',receiver_id.eq.'+user.id).order('created_at',{ascending:true});
 if(r.error){box.textContent='Messages could not be loaded: '+r.error.message;return;}
 box.innerHTML=(r.data||[]).length?r.data.map(m=>'<div class="chat-bubble '+(m.sender_id===user.id?'mine':'theirs')+'"><p>'+featureEsc(m.message_text)+'</p><small>'+(m.sender_id===user.id?'You':'Task partner')+' · '+new Date(m.created_at).toLocaleString('en-IN')+'</small></div>').join(''):'<div class="empty">No messages yet. Send the first message.</div>';
 box.scrollTop=box.scrollHeight;
}
document.getElementById('chatForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!activeChat||!chatPartner)return;const input=document.getElementById('chatText'),text=input.value.trim();if(!text)return;const b=e.currentTarget.querySelector('button');busy(b,true,'Send');const r=await db.from('messages').insert({task_id:activeChat,sender_id:user.id,receiver_id:chatPartner,message_text:text});busy(b,false,'Send');if(r.error){toast(r.error.message);return;}input.value='';await loadChatMessages();});
async function loadNotifications(){
 const list=document.getElementById('notificationList');const r=await db.from('notifications').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(100);
 if(r.error){list.textContent='Could not load notifications: '+r.error.message;return;}
 list.innerHTML=(r.data||[]).length?r.data.map(n=>'<article class="notification-item '+(!n.read_at?'unread':'')+'"><div><b>'+featureEsc(n.title)+'</b><p>'+featureEsc(n.body)+'</p><small>'+new Date(n.created_at).toLocaleString('en-IN')+'</small></div>'+(!n.read_at?'<button class="small-btn" data-read-notification="'+featureEsc(n.id)+'" type="button">Mark read</button>':'<small>Read</small>')+'</article>').join(''):'<div class="empty">You are all caught up. New task and message updates will appear here.</div>';
 list.querySelectorAll('[data-read-notification]').forEach(b=>b.addEventListener('click',async()=>{const q=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('id',b.dataset.readNotification).eq('user_id',user.id);if(q.error)toast(q.error.message);else loadNotifications();}));
 if(!vezlooNotifyChannel)vezlooNotifyChannel=db.channel('vezloo-notifications-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+user.id},()=>loadNotifications()).subscribe();
}
document.getElementById('markAllRead')?.addEventListener('click',async()=>{const r=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',user.id).is('read_at',null);if(r.error)toast(r.error.message);else loadNotifications();});
async function loadDisputeOptions(){
 const sel=document.getElementById('disputeTask'),against=document.getElementById('disputeAgainst');
 const own=await db.from('tasks').select('id,title,customer_id').eq('customer_id',user.id);let choices=[];
 if(!own.error)for(const t of own.data||[]){const a=await db.from('task_applications').select('worker_id').eq('task_id',t.id).eq('status','accepted');for(const x of a.data||[])choices.push({task:t,partner:x.worker_id});}
 const apps=await db.from('task_applications').select('task_id').eq('worker_id',user.id).eq('status','accepted');
 if(!apps.error&&apps.data.length){const tr=await db.from('tasks').select('id,title,customer_id').in('id',apps.data.map(a=>a.task_id));for(const t of tr.data||[])choices.push({task:t,partner:t.customer_id});}
 const uniq=[...new Map(choices.map(x=>[x.task.id+':'+x.partner,x])).values()];
 sel.innerHTML='<option value="">Choose your task</option>'+uniq.map(x=>'<option value="'+featureEsc(x.task.id)+'" data-partner="'+featureEsc(x.partner)+'">'+featureEsc(x.task.title)+'</option>').join('');
 sel.addEventListener('change',()=>{const p=sel.selectedOptions[0]?.dataset.partner||'';against.innerHTML=p?'<option value="'+featureEsc(p)+'">Task participant</option>':'<option value="">Choose participant</option>';});
}
async function submitDispute(e){e.preventDefault();const f=e.currentTarget,v=new FormData(f),task=String(v.get('task_id')||''),partner=String(v.get('against_user_id')||''),reason=String(v.get('reason')||''),details=String(v.get('details')||'').trim();if(!task||!partner)return toast('Choose a task and participant.');const b=f.querySelector('button');busy(b,true,'Submit dispute');const r=await db.from('disputes').insert({task_id:task,opened_by:user.id,against_user_id:partner,reason,details});busy(b,false,'Submit dispute');if(r.error)toast(r.error.message);else{toast('Dispute submitted for review.');f.reset();loadDisputeOptions();loadMyDisputes();}}
async function loadMyDisputes(){const el=document.getElementById('myDisputes');const r=await db.from('disputes').select('id,task_id,reason,details,status,resolution,created_at').or('opened_by.eq.'+user.id+',against_user_id.eq.'+user.id).order('created_at',{ascending:false});if(r.error){el.textContent=r.error.message;return;}el.innerHTML=(r.data||[]).length?r.data.map(d=>'<article class="notification-item"><div><b>'+featureEsc(d.reason)+'</b><p>'+featureEsc(d.details)+'</p><small>'+featureEsc(d.status)+' · '+new Date(d.created_at).toLocaleDateString('en-IN')+'</small>'+(d.resolution?'<p>'+featureEsc(d.resolution)+'</p>':'')+'</div></article>').join(''):'<p class="muted">No disputes have been submitted.</p>';}
async function submitVerification(e){e.preventDefault();const f=e.currentTarget,v=new FormData(f),b=f.querySelector('button');busy(b,true,'Submitting');const r=await db.from('verification_requests').insert({user_id:user.id,verification_type:String(v.get('verification_type')),applicant_note:String(v.get('applicant_note')||'').trim()||null,status:'pending'});busy(b,false,'Request review');if(r.error)toast(r.error.message);else{toast('Verification request submitted.');f.reset();loadVerificationHistory();}}
async function loadVerificationHistory(){const el=document.getElementById('verificationHistory'),r=await db.from('verification_requests').select('id,verification_type,status,applicant_note,reviewer_note,created_at').eq('user_id',user.id).order('created_at',{ascending:false});if(r.error){el.textContent=r.error.message;return;}el.innerHTML=(r.data||[]).length?r.data.map(x=>'<article class="notification-item"><div><b>'+featureEsc(x.verification_type)+'</b><p>'+featureEsc(x.applicant_note||'No note provided')+'</p><small>'+featureEsc(x.status)+' · '+new Date(x.created_at).toLocaleDateString('en-IN')+'</small>'+(x.reviewer_note?'<p>'+featureEsc(x.reviewer_note)+'</p>':'')+'</div></article>').join(''):'<p class="muted">No verification requests yet.</p>';}
async function loadAdmin(){
 const a=document.getElementById('adminTasks'),d=document.getElementById('adminDisputes'),v=document.getElementById('adminVerifications');
 if(user.app_metadata?.role!=='admin'){[a,d,v,document.getElementById('adminRefunds')].filter(Boolean).forEach(x=>x.textContent='Access denied. This account is not an administrator.');return;}
 if(a)a.innerHTML='<p class="muted">Manual task approvals are disabled. Tasks go live automatically after successful payment.</p>';
 const [dr,vr,pr,rf]=await Promise.all([db.from('disputes').select('*').in('status',['open','in_review']).order('created_at'),db.from('verification_requests').select('*').eq('status','pending').order('created_at'),db.from('payments').select('id,task_id,customer_id,amount_due,currency,status,provider,provider_order_id,created_at').order('created_at',{ascending:false}).limit(30),db.from('payment_refunds').select('id,payment_id,task_id,customer_id,amount,currency,reason,status,requested_at').eq('status','pending_review').order('requested_at',{ascending:true})]);
 d.innerHTML=dr.error?featureEsc(dr.error.message):(dr.data||[]).map(x=>'<article class="notification-item"><div><b>'+featureEsc(x.reason)+'</b><p>'+featureEsc(x.details)+'</p><button class="small-btn" data-admin-dispute="'+x.id+'" data-decision="resolved">Resolve</button> <button class="small-btn danger-btn" data-admin-dispute="'+x.id+'" data-decision="rejected">Reject</button></div></article>').join('')||'<p class="muted">No open disputes.</p>';
 v.innerHTML=vr.error?featureEsc(vr.error.message):(vr.data||[]).map(x=>'<article class="notification-item"><div><b>'+featureEsc(x.verification_type)+'</b><p>'+featureEsc(x.applicant_note||'')+'</p><button class="small-btn" data-admin-verification="'+x.id+'" data-decision="approved">Approve</button> <button class="small-btn danger-btn" data-admin-verification="'+x.id+'" data-decision="rejected">Reject</button></div></article>').join('')||'<p class="muted">No pending verification requests.</p>';
 const rfEl=document.getElementById('adminRefunds');
 if(rfEl){
  if(rf.error)rfEl.textContent='Could not load refund requests: '+rf.error.message;
  else{
   const rows=rf.data||[],taskIds=[...new Set(rows.map(x=>x.task_id))],userIds=[...new Set(rows.map(x=>x.customer_id))];
   const [trs,prs]=await Promise.all([taskIds.length?db.from('tasks').select('id,title').in('id',taskIds):{data:[]},userIds.length?db.from('profiles').select('id,full_name,email').in('id',userIds):{data:[]}]);
   const tm=new Map((trs.data||[]).map(x=>[x.id,x])),pm=new Map((prs.data||[]).map(x=>[x.id,x]));
   rfEl.innerHTML=rows.length?rows.map(x=>{const t=tm.get(x.task_id)||{},p=pm.get(x.customer_id)||{};return '<article class="notification-item"><div><b>'+featureEsc(t.title||'Task refund')+'</b><p>'+money(x.amount)+' '+featureEsc(x.currency||'INR')+' · '+featureEsc(p.full_name||p.email||'Customer')+'</p><p>Reason: '+featureEsc(x.reason||'Not provided')+'</p><small>Requested '+new Date(x.requested_at).toLocaleString('en-IN')+'</small><p><button class="small-btn" type="button" data-refund-review="'+featureEsc(x.id)+'" data-decision="approve">Approve & refund</button> <button class="small-btn danger-btn" type="button" data-refund-review="'+featureEsc(x.id)+'" data-decision="reject">Reject</button></p></div></article>';}).join(''):'<p class="muted">No pending refund requests.</p>';
   rfEl.querySelectorAll('[data-refund-review]').forEach(b=>b.addEventListener('click',async()=>{const decision=b.dataset.decision,note=prompt(decision==='approve'?'Optional admin note for approval:':'Reason for rejecting this refund request:');if(note===null)return;if(decision==='reject'&&!note.trim())return toast('Add a rejection reason.');if(!confirm(decision==='approve'?'Approve this request and submit a refund to Cashfree?':'Reject this refund request and reopen the task?'))return;const old=b.textContent;b.disabled=true;b.textContent='Processing…';try{const {data,error}=await db.functions.invoke('admin-review-task-refund',{body:{refund_id:b.dataset.refundReview,decision,note}});if(error)throw error;if(data?.error)throw new Error(data.error);toast(data?.message||'Refund request updated.');await loadAdmin();}catch(e){toast(e.message||'Could not review refund.');b.disabled=false;b.textContent=old;}}));
  }
 }
 const ph=document.getElementById('adminPayments');if(ph)ph.innerHTML=pr.error?featureEsc(pr.error.message):(pr.data||[]).map(x=>'<article class="notification-item"><div><b>'+featureEsc(x.provider_order_id||x.id)+'</b><p>'+money(x.amount_due)+' '+featureEsc(x.currency)+' · '+featureEsc(x.status)+'</p><small>'+featureEsc(x.provider)+' · '+new Date(x.created_at).toLocaleString('en-IN')+'</small></div></article>').join('')||'<p class="muted">No payment records.</p>';
 document.querySelectorAll('[data-admin-dispute]').forEach(b=>b.addEventListener('click',async()=>{const note=prompt('Add a resolution note:');if(note===null)return;const r=await db.from('disputes').update({status:b.dataset.decision,resolution:note,resolved_by:user.id,updated_at:new Date().toISOString()}).eq('id',b.dataset.adminDispute);if(r.error)toast(r.error.message);else loadAdmin();}));
 document.querySelectorAll('[data-admin-verification]').forEach(b=>b.addEventListener('click',async()=>{const note=prompt('Reviewer note (do not include sensitive ID numbers):')||'';const r=await db.from('verification_requests').update({status:b.dataset.decision,reviewer_note:note,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq('id',b.dataset.adminVerification);if(r.error)toast(r.error.message);else loadAdmin();}));
}
window.addEventListener('vezloo:ready',initVezlooFeatures);

async function loadPaymentHistory(){
 const el=document.getElementById('paymentHistory');if(!el)return;
 const [r,rr]=await Promise.all([
  db.from('payments').select('id,task_id,task_amount,customer_fee,amount_due,currency,status,provider,provider_order_id,created_at,paid_at').eq('customer_id',user.id).order('created_at',{ascending:false}),
  db.from('payment_refunds').select('payment_id,provider_refund_id,amount,status,provider_status,provider_arn,requested_at,processed_at').eq('customer_id',user.id).order('requested_at',{ascending:false})
 ]);
 if(r.error){el.textContent='Could not load payments: '+r.error.message;return;}
 const refundRows=rr.data||[];
 await Promise.all(refundRows.filter(x=>x.status==='pending').map(async x=>{
  const {data,error}=await db.functions.invoke('get-task-refund-status',{body:{payment_id:x.payment_id}});
  if(!error&&data&&!data.error){x.status=data.status;x.provider_status=data.provider_status;x.provider_arn=data.arn;x.processed_at=data.processed_at;}
 }));
 const refunds=new Map(refundRows.map(x=>[x.payment_id,x]));
 for(const p of r.data||[]){const rf=refunds.get(p.id);if(rf?.status==='processed')p.status='refunded';else if(rf?.status==='pending')p.status='refund_pending';else if(rf?.status==='failed'&&p.status==='refund_pending')p.status='paid';}
 const taskIds=[...new Set((r.data||[]).map(x=>x.task_id))];
 const tr=taskIds.length?await db.from('tasks').select('id,title,status').in('id',taskIds):{data:[]};
 const taskMap=new Map((tr.data||[]).map(x=>[x.id,x]));
 el.innerHTML=(r.data||[]).length?(r.data||[]).map(p=>{
  const refund=refunds.get(p.id),task=taskMap.get(p.task_id);
  const canRefund=p.status==='paid'&&task?.status==='open'&&!refund;
  const refundLine=refund?'<p>Refund: '+featureEsc(refund.status)+' · '+money(refund.amount)+' · '+featureEsc(refund.provider_status||'Awaiting gateway update')+(refund.provider_arn?' · ARN '+featureEsc(refund.provider_arn):'')+'</p>':'';
  return '<article class="notification-item"><div><b>'+money(p.amount_due||Number(p.task_amount)+Number(p.customer_fee))+' '+featureEsc(p.currency)+'</b><p>'+featureEsc(task?.title||'Task payment')+' · Task amount '+money(p.task_amount)+' · Platform fee '+money(p.customer_fee)+'</p><small>'+featureEsc(p.provider)+' · '+featureEsc(p.status)+' · '+new Date(p.created_at).toLocaleString('en-IN')+'</small>'+(p.paid_at?'<p>Paid '+new Date(p.paid_at).toLocaleString('en-IN')+'</p>':'')+refundLine+(canRefund?'<button class="small-btn danger-btn" type="button" data-request-refund="'+featureEsc(p.id)+'">Cancel task & request admin refund review</button>':'')+'</div></article>';
 }).join(''):'<div class="empty">No payment records yet. Your payment history will appear here after checkout.</div>';
 el.querySelectorAll('[data-request-refund]').forEach(b=>b.addEventListener('click',async()=>{
  const reason=prompt('Reason for cancelling this task and requesting a refund:','Task no longer required');
  if(reason===null)return;
  if(!confirm('This will cancel the task and request a full refund. Continue?'))return;
  const label=b.textContent;b.disabled=true;b.textContent='Requesting refund…';
  try{
   const {data,error}=await db.functions.invoke('request-task-refund',{body:{payment_id:b.dataset.requestRefund,reason}});
   if(error)throw error;
   if(data?.error)throw new Error(data.error);
   toast(data?.message||'Refund request submitted for admin review.');
   await loadPaymentHistory();
  }catch(e){console.error(e);toast(e.message||'Refund request failed. Contact support.');b.disabled=false;b.textContent=label;}
 }));
}