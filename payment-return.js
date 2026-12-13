'use strict';
async function checkVezlooPayment(){
 const el=document.getElementById('paymentStatus');if(!db||!user){el.textContent='Log in with the same account used to create this task payment.';return;}
 const id=new URLSearchParams(location.search).get('order_id');if(!id){el.textContent='No payment order was provided. Open your dashboard to check your task.';return;}
 el.textContent='Checking the server-confirmed payment record…';
 const r=await db.from('payments').select('status,amount_due,currency,task_id,created_at').eq('provider_order_id',id).eq('customer_id',user.id).maybeSingle();
 if(r.error){el.textContent='Could not check payment: '+r.error.message;return;}
 if(!r.data){el.textContent='Payment record not found yet. Wait briefly, then refresh. Do not pay again until you check your dashboard.';return;}
 const p=r.data;
 if(p.status==='paid')el.innerHTML='<h2>Payment confirmed ✓</h2><p>Amount received: <b>'+money(p.amount_due)+' '+featureReturnEsc(p.currency)+'</b></p><p>Your task has been submitted for platform review. It will become visible to workers only after approval.</p>';
 else if(p.status==='failed')el.innerHTML='<h2>Payment not completed</h2><p>The gateway marked this payment as failed. Your task remains a private draft.</p><a class="btn primary" href="dashboard.html">Return to dashboard</a>';
 else el.innerHTML='<h2>Payment is '+featureReturnEsc(p.status)+'</h2><p>We are waiting for the verified gateway notification. Refresh in a moment. Do not treat the bank redirect as payment confirmation.</p>';
}
function featureReturnEsc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
document.getElementById('refreshPayment')?.addEventListener('click',checkVezlooPayment);
window.addEventListener('vezloo:ready',checkVezlooPayment);
