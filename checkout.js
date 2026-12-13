'use strict';
let pendingDraftId=null;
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
   if(!remote&&!/^[0-9]{6}$/.test(String(v.get('pin')||'')))throw new Error('Enter a valid 6-digit PIN code.');
   if(!date||Number.isNaN(deadline.getTime())||deadline.getTime()<=Date.now())throw new Error('Choose a future deadline.');
   const payload={customer_id:user.id,title:String(v.get('title')).trim(),description:String(v.get('description')).trim(),category:String(v.get('category')).trim(),task_type:remote?'remote':'local',city:remote?null:String(v.get('city')||'').trim(),pincode:remote?null:String(v.get('pin')||'').trim(),skills:[],payment_per_worker:pay,workers_needed:workers,deadline:deadline.toISOString(),status:'draft',admin_approved:false};
   const made=await db.from('tasks').insert(payload).select('id').single();if(made.error)throw made.error;taskId=made.data.id;pendingDraftId=taskId;
  }
  await uploadTaskPhotos(taskId);
  const {data,error}=await db.functions.invoke('create-cashfree-order',{body:{task_id:taskId}});
  if(error){let message=error.message;try{const detail=await error.context.json();message=detail.error||message;}catch{}throw new Error(message);}if(data?.error)throw new Error(data.error);
  if(!data?.payment_session_id)throw new Error('Gateway did not return a secure payment session.');
  if(typeof Cashfree!=='function')throw new Error('Secure checkout library did not load. Refresh and retry.');
  const cashfree=Cashfree({mode:data.mode==='production'?'production':'sandbox'});
  await cashfree.checkout({paymentSessionId:data.payment_session_id,redirectTarget:'_self'});
 }catch(e){console.error(e);toast(e.message||'Checkout could not start. Your task draft has not been published.');}
 finally{busy(b,false,'Continue to secure payment →');}
}
document.getElementById('payPublishButton')?.addEventListener('click',beginVezlooCheckout);
