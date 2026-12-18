'use strict';
let pendingDraftId=null;

async function loadRetryDraft(){
 const retryId=new URLSearchParams(location.search).get('retry');
 if(!retryId)return;
 const start=async()=>{
  if(!db||!user)return;
  try{
   const {data:t,error}=await db.from('tasks').select('id,title,description,category,task_type,city,state,pincode,post_office,house_details,locality,landmark,latitude,longitude,payment_per_worker,workers_needed,deadline,status,customer_id').eq('id',retryId).maybeSingle();
   if(error||!t||t.customer_id!==user.id||t.status!=='draft'){toast('This saved draft is unavailable or has already been submitted. Check your dashboard.');return;}
   const f=document.getElementById('postForm');if(!f)return;
   const values={title:t.title,description:t.description,category:t.category,type:t.task_type==='remote'?'Remote':'Local',pin:t.pincode||'',post_office:t.post_office||'',house_details:t.house_details||'',locality:t.locality||'',landmark:t.landmark||'',latitude:t.latitude||'',longitude:t.longitude||'',pay:t.payment_per_worker,workers:t.workers_needed,deadline:t.deadline?new Date(t.deadline).toISOString().slice(0,10):''};
   Object.entries(values).forEach(([name,value])=>{const el=f.elements.namedItem(name);if(el)el.value=String(value);});
   document.getElementById('postType')?.dispatchEvent(new Event('change'));
   f.querySelectorAll('input,textarea,select').forEach(el=>el.disabled=true);
   const save=f.querySelector('button[type="submit"]');if(save)save.hidden=true;
   const heading=document.querySelector('.post-intro h1');if(heading)heading.textContent='Resume your saved task.';
   const intro=document.querySelector('.post-intro > p:not(.eyebrow)');if(intro)intro.textContent='This is your existing private draft. Review the saved details below and continue to its payment.';
   const how=document.querySelector('.post-intro .dash-card');if(how)how.hidden=true;
   const payButton=document.getElementById('payPublishButton');if(payButton)payButton.textContent='Pay for this saved task →';
   updateFee();
  }catch(e){console.error(e);toast('Could not load the saved task details.');}
 };
 if(window.__vezlooReady)start();else window.addEventListener('vezloo:ready',start,{once:true});
}
loadRetryDraft();
async function beginVezlooCheckout(){
 const f=document.getElementById('postForm');if(!f||!db)return;
 if(!user){toast('Log in before continuing to payment.');return openAuth('login');}
 const retryId=new URLSearchParams(location.search).get('retry');
 if(!retryId&&!f.reportValidity())return;
 const b=document.getElementById('payPublishButton');busy(b,true,'Preparing secure checkout…');
 try{
  const v=new FormData(f),remote=String(v.get('type')||'Local').toLowerCase()==='remote';
  let taskId=pendingDraftId||new URLSearchParams(location.search).get('retry');
  if(taskId){const check=await db.from('tasks').select('id,customer_id,status').eq('id',taskId).maybeSingle();if(check.error||!check.data||check.data.customer_id!==user.id||check.data.status!=='draft')throw new Error('This draft is unavailable for payment.');}
  if(!taskId){
   const date=String(v.get('deadline')||'');const deadline=new Date(date+'T23:59:59');
   const pay=Number(v.get('pay')),workers=Number(v.get('workers'));
   if(!Number.isFinite(pay)||pay<=0||pay>1e7)throw new Error('Enter a valid task amount.');
   if(!Number.isInteger(workers)||workers<1||workers>100)throw new Error('Workers needed must be between 1 and 100.');
   if(!remote&&!String(v.get('locality')||'').trim())throw new Error('Enter your locality, area or a nearby landmark.');
   if(!remote&&!/^[1-9][0-9]{5}$/.test(String(v.get('pin')||'')))throw new Error('Enter a valid 6-digit PIN code.');
   if(!date||Number.isNaN(deadline.getTime())||deadline.getTime()<=Date.now())throw new Error('Choose a future deadline.');
   const payload={customer_id:user.id,title:String(v.get('title')).trim(),description:String(v.get('description')).trim(),category:String(v.get('category')).trim(),task_type:remote?'remote':'local',city:null,state:null,pincode:remote?null:String(v.get('pin')||'').trim(),post_office:remote?null:String(v.get('post_office')||'').trim(),house_details:remote?null:String(v.get('house_details')||'').trim(),locality:remote?null:String(v.get('locality')||'').trim(),landmark:remote?null:String(v.get('landmark')||'').trim(),latitude:remote?null:(v.get('latitude')?Number(v.get('latitude')):null),longitude:remote?null:(v.get('longitude')?Number(v.get('longitude')):null),skills:[],payment_per_worker:pay,workers_needed:workers,deadline:deadline.toISOString(),status:'draft',admin_approved:false};
   const made=await createVerifiedTaskDraft(payload);taskId=made.task_id;pendingDraftId=taskId;
  }
  await uploadTaskPhotos(taskId);
  const {data,error}=await db.functions.invoke('create-cashfree-order',{body:{task_id:taskId}});
  if(error){let message=error.message;try{const detail=await error.context.json();message=detail.error||message;}catch{}throw new Error(message);}if(data?.error)throw new Error(data.error);
  if(!data?.payment_session_id)throw new Error('Gateway did not return a secure payment session.');
  // Use Cashfree Hosted Checkout for every device. The separate Order Pay
  // endpoint is not enabled on this merchant account (s2s_enabled_not_approved).
  // Hosted Checkout can show the merchant-enabled UPI Intent apps without
  // invoking the unapproved server-to-server Order Pay API.
  if(typeof Cashfree!=='function')throw new Error('Secure checkout library did not load. Refresh and retry.');
  const cashfree=Cashfree({mode:data.mode==='production'?'production':'sandbox'});
  const returnUrl='https://vezloo.github.io/payment-return.html?order_id='+encodeURIComponent(data.order_id);
  const checkoutResult=await cashfree.checkout({paymentSessionId:data.payment_session_id,redirectTarget:'_self'});
  if(checkoutResult?.paymentDetails){window.location.assign(returnUrl);return;}
  if(checkoutResult?.error){console.error('Cashfree checkout result:',checkoutResult.error);toast('Payment status is being verified. Do not pay again.');}
 }catch(e){console.error(e);toast(e.message||'Checkout could not start. Your task draft has not been published.');}
 finally{busy(b,false,'Continue to secure payment →');}
}
document.getElementById('payPublishButton')?.addEventListener('click',beginVezlooCheckout);
