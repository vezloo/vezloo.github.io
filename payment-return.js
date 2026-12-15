'use strict';
let paymentCheckTimer=null;
async function checkVezlooPayment(){
 const el=document.getElementById('paymentStatus');if(!el)return;
 if(!db||!user){el.textContent='Log in with the same account used to create this task payment.';return;}
 const params=new URLSearchParams(location.search),linkId=params.get('link_id'),orderId=params.get('order_id');if(!linkId&&!orderId){el.textContent='No payment reference was provided. Open your dashboard to check your task.';return;}
 el.textContent='Checking the server-confirmed payment record…';
 let query=db.from('payments').select('status,amount_due,currency,task_id,created_at').eq('customer_id',user.id);
 query=linkId?query.eq('provider_link_id',linkId):query.eq('provider_order_id',orderId);
 const r=await query.maybeSingle();
 if(r.error){el.textContent='Could not check payment: '+r.error.message;return;}
 if(!r.data){el.textContent='Payment record not found yet. Open your dashboard to check your task.';return;}
 const p=r.data;
 if(p.status==='paid'){
  if(paymentCheckTimer)clearInterval(paymentCheckTimer);
  el.innerHTML='<h2>Payment confirmed ✓</h2><p>Amount received: <b>'+money(p.amount_due)+' '+featureReturnEsc(p.currency)+'</b></p><p>Your payment is confirmed. Your task status is available in your dashboard.</p><a class="btn primary" href="dashboard.html">Open dashboard</a>';
 }else if(p.status==='failed'){
  if(paymentCheckTimer)clearInterval(paymentCheckTimer);
  el.innerHTML='<h2>Payment not completed</h2><p>The gateway marked this payment as failed. Your task remains a private draft.</p><a class="btn primary" href="dashboard.html">Return to dashboard</a>';
 }else{
  el.innerHTML='<h2>Payment is being confirmed</h2><p>We are waiting for Cashfree’s verified notification. This page will check automatically. Do not pay again.</p>';
 }
}
function featureReturnEsc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
document.getElementById('refreshPayment')?.addEventListener('click',checkVezlooPayment);
window.addEventListener('vezloo:ready',()=>{
 checkVezlooPayment();
 if(paymentCheckTimer)clearInterval(paymentCheckTimer);
 paymentCheckTimer=setInterval(checkVezlooPayment,4000);
});
