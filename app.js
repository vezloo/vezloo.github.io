'use strict';
const SUPABASE_URL='https://mucncwkpxqxykpzvxfjf.supabase.co';
const SUPABASE_KEY='sb_publishable_qTjmmzWx-wmM9fAOWHkXfQ_zdBvdn7E';
let db=null,user=null,profile=null,professionalProfile=null,tasks=[],toastTimer=null;
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2});
function toast(m){const e=$('#toast');if(!e){console.log(m);return;}e.textContent=m;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),4000);}
function busy(b,on,label){if(b){b.disabled=on;b.textContent=on?'Please wait…':label;}}
function openModal(html){const c=$('#modalContent'),b=$('#modalBackdrop');if(!c||!b)return toast('Unable to open this window.');c.innerHTML=html;b.hidden=false;$('#modalClose')?.focus();}
function closeModal(){if($('#modalBackdrop'))$('#modalBackdrop').hidden=true;}
function updateAuthButtons(){const a=$('.top-actions');if(a)a.innerHTML=user?'<button class="btn ghost" data-action="profile" type="button">My profile</button><button class="btn primary" data-action="logout" type="button">Log out</button>':'<button class="btn ghost" data-action="login" type="button">Log in</button><button class="btn primary" data-action="signup" type="button">Join VEZLOO</button>';}
async function loadProfile(){
 if(!user){profile=null;professionalProfile=null;return;}
 let r=await db.from('profiles').select('*').eq('id',user.id).maybeSingle();
 if(r.error){console.error(r.error);profile=null;professionalProfile=null;return;}
 profile=r.data;
 if(!profile){
  const m=user.user_metadata||{};
  const created=await db.from('profiles').insert({id:user.id,full_name:String(m.full_name||'VEZLOO member'),mobile_number:String(m.mobile_number||''),email:user.email||'',occupation:m.occupation||null});
  if(created.error){console.error(created.error);return;}
  const fresh=await db.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(fresh.error){console.error(fresh.error);return;}
  profile=fresh.data;
 }
 const pr=await db.from('worker_profiles').select('*').eq('user_id',user.id).maybeSingle();
 if(pr.error){console.error(pr.error);professionalProfile=null;return;}
 professionalProfile=pr.data;
 if(!professionalProfile && profile){
  const made=await db.from('worker_profiles').insert({user_id:user.id,display_name:profile.full_name||'VEZLOO member',occupation:profile.occupation,city:profile.city,bio:profile.bio,skills:profile.skills||[]}).select('*').single();
  if(made.error){console.error(made.error);return;}
  professionalProfile=made.data;
 }
}
function showProfile(){
 if(!user)return openAuth('login');
 const p=profile||{},w=professionalProfile||{},m=user.user_metadata||{};
 openModal(`<p class="eyebrow">YOUR VEZLOO IDENTITY</p><h2 id="modalTitle">Professional profile</h2><p class="muted">Build a profile customers can use to understand your experience and choose you for suitable work. Your email and mobile number remain private.</p>
 <form id="professionalProfileForm">
 <div class="avatar-editor"><img id="profilePhotoPreview" src="${esc(w.avatar_url||'')}" alt="Profile photo" class="${w.avatar_url?'has-photo':''}"><div><label class="avatar-upload-label" for="profilePhoto">Profile photo</label><input id="profilePhoto" name="profile_photo" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG or WebP · maximum 3 MB</small></div></div>
 <label>Display name<input name="display_name" maxlength="100" required value="${esc(w.display_name||p.full_name||m.full_name||'')}"></label>
 <label>Occupation / professional headline<input name="occupation" maxlength="100" value="${esc(w.occupation||p.occupation||m.occupation||'')}" placeholder="e.g. Agriculture graduate"></label>
 <label>City<input name="city" maxlength="100" value="${esc(w.city||p.city||'')}"></label>
 <label>About me<textarea name="bio" rows="3" maxlength="700" placeholder="Introduce yourself and the work you can do.">${esc(w.bio||p.bio||'')}</textarea></label>
 <label>Qualifications<input name="qualification" maxlength="250" value="${esc(w.qualification||'')}" placeholder="e.g. B.Sc. Agriculture"></label>
 <label>Education level<input name="education_level" maxlength="100" value="${esc(w.education_level||'')}" placeholder="e.g. Undergraduate / Graduate"></label>
 <label>Skills (comma-separated)<input name="skills" maxlength="500" value="${esc((w.skills||p.skills||[]).join(', '))}" placeholder="e.g. Excel, farm management, research"></label>
 <label>Languages known (comma-separated)<input name="languages" maxlength="300" value="${esc((w.languages||[]).join(', '))}" placeholder="e.g. Hindi - fluent, English - intermediate"></label>
 <label>Communication / work preference<input name="communication" maxlength="180" value="${esc(w.communication||'')}" placeholder="e.g. Clear written communication, comfortable with calls"></label>
 <label>Relevant experience (years)<input name="experience_years" type="number" min="0" max="60" step="0.5" value="${Number(w.experience_years||0)}"></label>
 <label>Portfolio or work sample link (optional)<input name="portfolio_url" type="url" maxlength="500" value="${esc(w.portfolio_url||'')}" placeholder="https://..."></label>
 <label class="profile-visibility"><input type="checkbox" name="is_public" ${w.is_public!==false?'checked':''}> Show my professional profile to other VEZLOO users</label>
 <button class="btn primary full-btn" type="submit">Save professional profile</button>
 </form>
 <p class="form-foot">Qualifications and skills are self-reported unless VEZLOO separately verifies supporting documents. Your email and phone number are never shown on this profile.</p>
 <button class="btn ghost full-btn" id="profileLogout" type="button">Log out</button>`);
 $('#professionalProfileForm')?.addEventListener('submit',saveProfessionalProfile);
 $('#profileLogout')?.addEventListener('click',signOut);
 $('#profilePhoto')?.addEventListener('change',e=>{const file=e.target.files?.[0],img=$('#profilePhotoPreview');if(!file||!img)return;const reader=new FileReader();reader.onload=()=>{img.src=reader.result;img.classList.add('has-photo');};reader.readAsDataURL(file);});
}
 
function splitList(v){return String(v||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,30);}
async function saveProfessionalProfile(e){
 e.preventDefault();if(!user)return openAuth('login');
 const f=e.currentTarget,v=new FormData(f),b=f.querySelector('[type=submit]'),label=b.textContent;
 const name=String(v.get('display_name')||'').trim(),occupation=String(v.get('occupation')||'').trim(),city=String(v.get('city')||'').trim(),bio=String(v.get('bio')||'').trim();
 const skills=splitList(v.get('skills')),languages=splitList(v.get('languages')),experience=Number(v.get('experience_years')||0),portfolio=String(v.get('portfolio_url')||'').trim();
 if(!name)return toast('Add your display name.');
 if(!Number.isFinite(experience)||experience<0||experience>60)return toast('Enter experience between 0 and 60 years.');
 if(portfolio&&!/^https?:\/\//i.test(portfolio))return toast('Portfolio link must start with https:// or http://.');
 busy(b,true,label);
 try{
  const base=await db.from('profiles').update({full_name:name,occupation:occupation||null,city:city||null,bio:bio||null,skills}).eq('id',user.id);
  if(base.error)throw base.error;
  let avatarUrl=professionalProfile?.avatar_url||null;const photo=f.elements.namedItem('profile_photo')?.files?.[0];if(photo){if(!['image/jpeg','image/png','image/webp'].includes(photo.type))throw new Error('Choose a JPG, PNG or WebP image.');if(photo.size>3*1024*1024)throw new Error('Profile photo must be 3 MB or smaller.');const ext=photo.type==='image/png'?'png':photo.type==='image/webp'?'webp':'jpg';const path=`${user.id}/profile-${Date.now()}.${ext}`;const uploaded=await db.storage.from('avatars').upload(path,photo,{cacheControl:'3600',upsert:false,contentType:photo.type});if(uploaded.error)throw uploaded.error;avatarUrl=db.storage.from('avatars').getPublicUrl(path).data.publicUrl;}
  const pub=await db.from('worker_profiles').upsert({user_id:user.id,display_name:name,avatar_url:avatarUrl,occupation:occupation||null,city:city||null,bio:bio||null,skills,qualification:String(v.get('qualification')||'').trim()||null,education_level:String(v.get('education_level')||'').trim()||null,languages,communication:String(v.get('communication')||'').trim()||null,experience_years:experience,portfolio_url:portfolio||null,is_public:v.get('is_public')==='on',updated_at:new Date().toISOString()},{onConflict:'user_id'});
  if(pub.error)throw pub.error;
  await loadProfile();toast('Professional profile saved.');showProfile();
 }catch(err){console.error(err);toast(err.message||'Could not save your profile.');busy(b,false,label);}
}
async function showPublicProfile(userId){
 if(!userId)return;
 try{
  const [pr,rr]=await Promise.all([db.from('worker_profiles').select('*').eq('user_id',userId).maybeSingle(),db.from('reviews').select('rating,comment,created_at').eq('reviewee_id',userId).order('created_at',{ascending:false})]);
  if(pr.error)throw pr.error;if(rr.error)throw rr.error;
  const p=pr.data;if(!p||p.is_public===false){openModal('<p class="eyebrow">VEZLOO PROFILE</p><h2 id="modalTitle">Profile is private</h2><p>This member has chosen not to display their professional profile.</p>');return;}
  const reviews=rr.data||[],avg=reviews.length?reviews.reduce((a,x)=>a+Number(x.rating||0),0)/reviews.length:0;
  const stars=n=>'★'.repeat(Math.max(0,Math.min(5,Math.round(n))))+'☆'.repeat(5-Math.max(0,Math.min(5,Math.round(n))));
  openModal(`<p class="eyebrow">VEZLOO PROFESSIONAL PROFILE</p>${p.avatar_url?`<img class="public-profile-photo" src="${esc(p.avatar_url)}" alt="Profile photo">`:`<div class="public-profile-photo avatar-placeholder">${esc((p.display_name||"V").slice(0,1).toUpperCase())}</div>`}<h2 id="modalTitle">${esc(p.display_name||'VEZLOO member')}</h2><p class="muted">${esc(p.occupation||'Member')} ${p.city?'· '+esc(p.city):''}</p>
  <div class="profile-rating"><span class="stars">${stars(avg)}</span> <b>${reviews.length?avg.toFixed(1):'New'}</b> <span class="muted">(${reviews.length} reviews)</span></div>
  ${p.bio?`<h3>About</h3><p>${esc(p.bio)}</p>`:''}
  ${p.qualification?`<h3>Qualifications</h3><p>${esc(p.qualification)} ${p.education_level?'· '+esc(p.education_level):''}</p>`:''}
  ${(p.skills||[]).length?`<h3>Skills</h3><div class="profile-tags">${p.skills.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:''}
  ${(p.languages||[]).length?`<h3>Languages</h3><p>${(p.languages||[]).map(esc).join(' · ')}</p>`:''}
  ${p.communication?`<h3>Communication</h3><p>${esc(p.communication)}</p>`:''}
  <p><b>Experience:</b> ${Number(p.experience_years||0)} years</p>
  ${p.portfolio_url?`<p><a class="text-link" href="${esc(p.portfolio_url)}" target="_blank" rel="noopener">View portfolio / work sample →</a></p>`:''}
  <h3>Recent reviews</h3>${reviews.length?reviews.slice(0,5).map(x=>`<div class="profile-review"><span class="stars">${stars(Number(x.rating))}</span><p>${esc(x.comment||'No written comment.')}</p><small>${new Date(x.created_at).toLocaleDateString('en-IN')}</small></div>`).join(''):'<p class="muted">No reviews yet.</p>'}
  <p class="form-foot">Ratings can only be submitted by the other participant after a task is marked completed. Qualifications are self-reported unless verified separately.</p>`);
 }catch(err){console.error(err);toast(err.message||'Could not load this profile.');}
}
function openReviewForm(taskId,revieweeId,revieweeName){
 if(!user)return openAuth('login');
 openModal(`<p class="eyebrow">COMPLETED TASK REVIEW</p><h2 id="modalTitle">Rate ${esc(revieweeName||'your work partner')}</h2><p>Share an honest rating after the task is completed.</p>
 <form id="reviewForm"><input type="hidden" name="rating" value="0"><div class="review-stars" role="group" aria-label="Choose a rating">${[1,2,3,4,5].map(n=>`<button type="button" class="review-star" data-star="${n}" aria-label="${n} stars">★</button>`).join('')}</div><p class="muted" id="ratingHint">Select 1 to 5 stars.</p><label>Written feedback (optional)<textarea name="comment" rows="4" maxlength="1000" placeholder="What went well? What should others know?"></textarea></label><button class="btn primary full-btn" type="submit">Submit rating</button></form>`);
 const form=$('#reviewForm'),hidden=form?.elements.namedItem('rating'),hint=$('#ratingHint');
 form?.querySelectorAll('[data-star]').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.star);hidden.value=String(n);form.querySelectorAll('[data-star]').forEach(x=>x.classList.toggle('selected',Number(x.dataset.star)<=n));if(hint)hint.textContent=`${n} out of 5 stars`;}));
 form?.addEventListener('submit',async e=>{e.preventDefault();const rating=Number(hidden.value);if(rating<1||rating>5)return toast('Select a star rating first.');const b=form.querySelector('[type=submit]'),label=b.textContent;busy(b,true,label);try{const r=await db.from('reviews').insert({task_id:taskId,reviewer_id:user.id,reviewee_id:revieweeId,rating,comment:String(new FormData(form).get('comment')||'').trim()||null});if(r.error)throw r.error;toast('Your rating has been submitted.');closeModal();await loadDashboard();const rp=$('#reviewPanel');if(rp)await loadCustomerReviewTargets(taskId);}catch(err){console.error(err);toast(err.code==='23505'?'You have already reviewed this person for this task.':err.message||'Could not submit your rating.');busy(b,false,label);}});
}
async function loadCustomerReviewTargets(taskId){
 const panel=$('#reviewPanel');if(!panel||!user)return;
 try{
  const [ar,rr]=await Promise.all([db.from('task_applications').select('worker_id').eq('task_id',taskId).eq('status','accepted'),db.from('reviews').select('reviewee_id').eq('task_id',taskId).eq('reviewer_id',user.id)]);
  if(ar.error)throw ar.error;if(rr.error)throw rr.error;
  const ids=(ar.data||[]).map(x=>x.worker_id),done=new Set((rr.data||[]).map(x=>x.reviewee_id));
  if(!ids.length){panel.innerHTML='';return;}
  const pr=await db.from('worker_profiles').select('user_id,display_name,is_public').in('user_id',ids);if(pr.error)throw pr.error;
  const names=Object.fromEntries((pr.data||[]).map(x=>[x.user_id,x.display_name||'Worker']));
  panel.innerHTML='<h3>Rate your workers</h3>'+ids.map(id=>`<div class="review-target"><span>${esc(names[id]||'Worker')}</span>${done.has(id)?'<span class="muted">Rated ✓</span>':`<button class="small-btn primary" type="button" data-rate-task="${esc(taskId)}" data-rate-user="${esc(id)}" data-rate-name="${esc(names[id]||'Worker')}">Rate worker ★</button>`}</div>`).join('');
 }catch(err){console.error(err);panel.innerHTML='<p class="muted">Could not load rating options.</p>';}
}
function openAuth(mode='login'){if(!db)return toast('Connection is not ready. Refresh and try again.');if(user)return showProfile();const signup=mode==='signup';openModal(`<p class="eyebrow">VEZLOO ACCOUNT</p><h2 id="modalTitle">${signup?'Create your account':'Welcome back'}</h2><p>One account can be used as both a customer and a worker.</p><form id="authForm">${signup?'<label>Full name<input name="name" required maxlength="100"></label><label>Mobile number<input name="phone" type="tel" required maxlength="15" placeholder="+91 9876543210"></label><label>Occupation (optional)<input name="occupation" maxlength="100"></label>':''}<label>Email address<input name="email" type="email" required></label><label>Password<input name="password" type="password" minlength="8" required></label><button class="btn primary full-btn" type="submit">${signup?'Create account':'Log in'}</button></form><p class="form-foot">Email confirmation may be required. Mobile verification is not enabled.</p><button class="text-link" id="switchAuth" type="button">${signup?'Already registered? Log in':'New to VEZLOO? Create an account'}</button>`);
$('#switchAuth')?.addEventListener('click',()=>openAuth(signup?'login':'signup'));
$('#authForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('[type=submit]'),v=new FormData(f),email=String(v.get('email')||'').trim().toLowerCase(),password=String(v.get('password')||''),label=signup?'Create account':'Log in';busy(b,true,label);try{const r=signup?await db.auth.signUp({email,password,options:{data:{full_name:String(v.get('name')||'').trim(),mobile_number:String(v.get('phone')||'').trim(),occupation:String(v.get('occupation')||'').trim()},emailRedirectTo:location.origin}}):await db.auth.signInWithPassword({email,password});if(r.error)throw r.error;closeModal();if(r.data.session?.user){user=r.data.session.user;await loadProfile();updateAuthButtons();await refreshAll();toast(signup?'Account created.':'Welcome back to VEZLOO.');}else toast('Registration submitted. Check your email to confirm.');}catch(err){console.error(err);toast(err.message||'Authentication failed.');busy(b,false,label);}});}
async function signOut(){const r=await db.auth.signOut();if(r.error)return toast(r.error.message);user=null;profile=null;updateAuthButtons();closeModal();await refreshAll();toast('You have logged out.');}
function normalise(r){return{id:r.id,customer_id:r.customer_id,title:r.title||'Untitled task',description:r.description||'',category:r.category||'Others',type:String(r.task_type).toLowerCase()==='remote'?'Remote':'Local',city:r.city||'',pincode:r.pincode||'',pay:Number(r.payment_per_worker||0),workers:Number(r.workers_needed||1),deadline:r.deadline,created_at:r.created_at};}
function locationText(t){return t.type==='Remote'?'Remote · Work from anywhere':[t.house_details,t.locality,t.landmark,t.post_office,t.city,t.state,t.pincode].filter(Boolean).join(', ')||'Location not specified';}
async function loadTasks(){const g=$('#taskGrid');if(g)g.innerHTML='<div class="empty">Loading available tasks…</div>';try{const r=await db.from('tasks').select('*').eq('admin_approved',true).eq('status','open').order('created_at',{ascending:false});if(r.error)throw r.error;tasks=(r.data||[]).map(normalise);if(tasks.length){const photos=await db.from('task_photos').select('task_id,storage_path').in('task_id',tasks.map(t=>t.id));if(!photos.error){for(const p of photos.data||[]){const t=tasks.find(x=>x.id===p.task_id);if(t&&!t.photoUrl)t.photoUrl=db.storage.from('task-photos').getPublicUrl(p.storage_path).data.publicUrl;}}}renderTasks();if($('.demo-note'))$('.demo-note').textContent='Only approved and available VEZLOO tasks are shown here.';const d=$('#tasks .section-head .muted');if(d)d.textContent='Browse available tasks posted by customers on VEZLOO.';}catch(e){console.error(e);if(g)g.innerHTML=`<div class="empty">Could not load tasks. ${esc(e.message||'')}</div>`;}}
function renderTasks(){const g=$('#taskGrid');if(!g)return;const q=($('#searchInput')?.value||'').trim().toLowerCase(),type=$('#typeFilter')?.value||'all',cat=$('#categoryFilter')?.value||'all',sort=$('#sortFilter')?.value||'newest';let list=tasks.filter(t=>(type==='all'||type===t.type)&&(cat==='all'||cat===t.category)&&(!q||[t.title,t.description,t.category,t.city,t.pincode,t.type].join(' ').toLowerCase().includes(q)));if(sort==='pay-high')list.sort((a,b)=>b.pay-a.pay);else if(sort==='pay-low')list.sort((a,b)=>a.pay-b.pay);else list.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));if(!list.length){g.innerHTML='<div class="empty">No approved tasks are available right now. Try another search later.</div>';return;}g.innerHTML=list.map(t=>`<article class="task-card"><div class="task-meta"><span class="pill ${t.type==='Remote'?'remote':''}">${esc(t.type.toUpperCase())}</span><span class="muted">${esc(t.category)}</span></div>${t.photoUrl?'<a class="task-card-photo" href="'+esc(t.photoUrl)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+esc(t.photoUrl)+'" alt="Work area reference photo"></a>':''}<h3>${esc(t.title)}</h3><p>${esc(t.description)}</p><div class="task-location">⌖ ${esc(locationText(t))}</div><div class="task-bottom"><div class="task-pay">${money(t.pay)} <small>/ worker</small></div><button class="small-btn" data-task-id="${esc(t.id)}" type="button">View task →</button></div></article>`).join('');}
async function showTask(id){const t=tasks.find(x=>String(x.id)===String(id));if(!t)return toast('This task is no longer available.');const owner=!!user&&t.customer_id===user.id;openModal(`<p class="eyebrow">${esc(t.type.toUpperCase())} TASK</p><h2 id="modalTitle">${esc(t.title)}</h2><p>${esc(t.description)}</p><p><b>Location:</b> ${esc(locationText(t))}<br><b>Category:</b> ${esc(t.category)}<br><b>Workers needed:</b> ${t.workers}<br><b>Deadline:</b> ${esc(t.deadline?new Date(t.deadline).toLocaleDateString('en-IN'):'Not specified')}</p><h2>${money(t.pay)} <small>per worker</small></h2>${!user?'<p>Log in to apply.</p><button class="btn primary" id="taskLoginButton" type="button">Log in to apply</button>':owner?'<div id="applicantPanel"><p>Loading applicants…</p></div>':'<label>Message to customer (optional)<textarea id="applicationMessage" rows="3" maxlength="500" placeholder="Describe your experience and availability. Do not include phone numbers or external contact details."></textarea></label><button class="btn primary full-btn" id="applyTaskButton" type="button">Apply for task</button>'}`);const photoMarkup=await getTaskPhotoMarkup(t.id);if(photoMarkup)$('#modalContent')?.insertAdjacentHTML('beforeend',photoMarkup);$('#taskLoginButton')?.addEventListener('click',()=>openAuth('login'));$('#applyTaskButton')?.addEventListener('click',()=>applyTask(t));if(owner)await loadApplicants(t.id);}
async function applyTask(t){if(!user)return openAuth('login');if(t.customer_id===user.id)return toast('You cannot apply to your own task.');const b=$('#applyTaskButton'),label=b?.textContent||'Apply for task';busy(b,true,label);try{const message=String($('#applicationMessage')?.value||'').trim();if(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(message)||/(\+?91[ -]?)?[6-9][0-9]{9}/.test(message)||/whats[ -]?app|telegram|phone number|call me|contact me|my number|mobile number/i.test(message)){toast('Do not share phone numbers or external contact details. Use VEZLOO to communicate.');busy(b,false,label);return;}const r=await db.from('task_applications').insert({task_id:t.id,worker_id:user.id,message,status:'pending'});if(r.error)throw r.error;closeModal();toast('Your application has been sent.');await loadDashboard();}catch(e){console.error(e);toast(e.code==='23505'?'You have already applied.':e.message||'Application failed.');busy(b,false,label);}}
async function loadApplicants(taskId){
 const panel=$('#applicantPanel');if(!panel)return;
 try{
  const r=await db.rpc('get_task_applicants',{p_task_id:taskId});if(r.error)throw r.error;
  const data=r.data||[];if(!data.length){panel.innerHTML='<p>No applications received yet.</p>';return;}
  const ids=[...new Set(data.map(a=>a.worker_id))];
  const [pr,rv]=await Promise.all([db.from('worker_profiles').select('user_id,display_name,is_public').in('user_id',ids),db.from('reviews').select('reviewee_id,rating').in('reviewee_id',ids)]);
  if(pr.error)throw pr.error;if(rv.error)throw rv.error;
  const names=Object.fromEntries((pr.data||[]).map(x=>[x.user_id,x.display_name]));
  const stats={};(rv.data||[]).forEach(x=>{stats[x.reviewee_id]??={sum:0,count:0};stats[x.reviewee_id].sum+=Number(x.rating);stats[x.reviewee_id].count++;});
  panel.innerHTML='<h3>Worker applications</h3>'+data.map(a=>{const id=a.worker_id,st=stats[id],avg=st?st.sum/st.count:0,name=names[id]||a.full_name||'VEZLOO worker',status=a.application_status||a.status||'pending';return `<article class="dash-card" style="margin:12px 0"><h3>${esc(name)}</h3><p><b>Occupation:</b> ${esc(a.occupation||'Not provided')}<br><b>City:</b> ${esc(a.city||'Not provided')}<br><b>Skills:</b> ${esc(Array.isArray(a.skills)?a.skills.join(', '):'Not provided')}<br><b>Rating:</b> <span class="stars">${st?'★'.repeat(Math.round(avg))+'☆'.repeat(5-Math.round(avg)):'☆☆☆☆☆'}</span> ${st?avg.toFixed(1)+' ('+st.count+')':'No reviews yet'}<br><b>Message:</b> ${esc(a.application_message||a.message||'No message')}<br><b>Status:</b> ${esc(status)}</p><div class="task-action-row"><button class="small-btn" data-view-profile="${esc(id)}" type="button">View professional profile</button>${status==='pending' ? ('<button class="small-btn primary" data-accept-application="'+esc(a.application_id)+'" type="button">Accept worker</button><button class="small-btn danger-btn" data-reject-application="'+esc(a.application_id)+'" type="button">Reject</button>') : status==='accepted'?'<span class="muted">Worker selected ✓</span>':status==='rejected'?'<span class="muted">Application rejected</span>':''}</div></article>`;}).join('');
  panel.querySelectorAll('[data-accept-application]').forEach(b=>b.addEventListener('click',async()=>{const label=b.textContent;busy(b,true,label);try{const q=await db.rpc('accept_task_application',{p_application_id:b.dataset.acceptApplication});if(q.error)throw q.error;toast(q.data||'Worker accepted.');await openOwnTask(taskId);}catch(e){console.error(e);toast(e.message||'Could not accept worker.');busy(b,false,label);}}));
  panel.querySelectorAll('[data-reject-application]').forEach(b=>b.addEventListener('click',async()=>{const label=b.textContent;busy(b,true,label);try{const q=await db.rpc('reject_task_application',{p_application_id:b.dataset.rejectApplication});if(q.error)throw q.error;toast(q.data||'Application rejected.');await loadApplicants(taskId);}catch(e){console.error(e);toast(e.message||'Could not reject application.');busy(b,false,label);}}));
 }catch(e){console.error(e);panel.innerHTML=`<p>Could not load applicants: ${esc(e.message||'')}</p>`;}
}
async function openOwnTask(id){
 const r=await db.from('tasks').select('*').eq('id',id).eq('customer_id',user.id).maybeSingle();if(r.error||!r.data)return toast('Could not open this task.');
 const t=r.data,canEdit=['draft','pending_review','open'].includes(t.status),canCancel=['draft','pending_review','open'].includes(t.status);
 openModal(`<p class="eyebrow">YOUR TASK</p><h2 id="modalTitle">${esc(t.title)}</h2><p>${esc(t.description||'')}</p><p><b>Status:</b> ${esc(t.status)}<br><b>Category:</b> ${esc(t.category)}<br><b>Payment per worker:</b> ${money(t.payment_per_worker)}<br><b>Workers needed:</b> ${Number(t.workers_needed||1)}<br><b>Deadline:</b> ${esc(t.deadline?new Date(t.deadline).toLocaleDateString('en-IN'):'Not specified')}</p><div class="task-action-row">${canEdit?'<button class="btn primary" id="editTaskButton" type="button">Edit task</button>':''}${canCancel?'<button class="small-btn danger-btn" id="cancelTaskButton" type="button">Cancel task</button>':''}</div><div id="applicantPanel"><p>Loading applications…</p></div><div id="submissionPanel"><p>Loading work submissions…</p></div><div id="reviewPanel"></div>`);
 $('#editTaskButton')?.addEventListener('click',()=>showEditTask(t));$('#cancelTaskButton')?.addEventListener('click',()=>cancelOwnTask(t.id,$('#cancelTaskButton')));
 await Promise.all([loadApplicants(t.id),loadTaskSubmissions(t.id),t.status==='completed'?loadCustomerReviewTargets(t.id):Promise.resolve()]);
}
function showEditTask(t){const remote=t.task_type==='remote';openModal(`<p class="eyebrow">EDIT TASK</p><h2 id="modalTitle">Update task details</h2><form id="editTaskForm"><label>Task title<input name="title" required maxlength="90" value="${esc(t.title)}"></label><label>Category<select name="category" required>${['Delivery','Cleaning','Loading & Unloading','Farm Work','Event Help','Shop Help','Research','Others'].map(x=>`<option ${t.category===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Work type<select name="type"><option value="local" ${!remote?'selected':''}>Local</option><option value="remote" ${remote?'selected':''}>Remote</option></select></label><label>Description<textarea name="description" rows="4" required minlength="10" maxlength="1500">${esc(t.description||'')}</textarea></label><label>City<input name="city" value="${esc(t.city||'')}"></label><label>6-digit PIN code<input name="pin" inputmode="numeric" maxlength="6" value="${esc(t.pincode||'')}"></label><label>Payment per worker (₹)<input name="pay" type="number" min="1" max="10000000" required value="${Number(t.payment_per_worker)}"></label><label>Workers needed<input name="workers" type="number" min="1" max="100" required value="${Number(t.workers_needed||1)}"></label><label>Deadline<input name="deadline" type="date" required value="${t.deadline?new Date(t.deadline).toISOString().slice(0,10):''}"></label><p class="form-foot">Saving changes returns this task to a private draft for review. It will no longer appear in the public task list until approved and published.</p><button class="btn primary full-btn" type="submit">Save changes</button></form>`);$('#editTaskForm')?.addEventListener('submit',e=>saveTaskEdit(e,t.id));}
async function saveTaskEdit(e,id){e.preventDefault();if(!user)return openAuth('login');const f=e.currentTarget;if(!f.reportValidity())return;const v=new FormData(f),type=String(v.get('type')),date=String(v.get('deadline')),deadline=new Date(date+'T23:59:59');const city=String(v.get('city')||'').trim(),pin=String(v.get('pin')||'').trim();if(type==='local'&&(!city||! /^[0-9]{6}$/.test(pin)))return toast('Enter a city and valid 6-digit PIN code.');if(deadline<=new Date())return toast('Choose a future deadline.');const b=f.querySelector('[type=submit]'),label=b.textContent;busy(b,true,label);try{const r=await db.rpc('update_own_task',{p_task_id:id,p_title:String(v.get('title')).trim(),p_description:String(v.get('description')).trim(),p_category:String(v.get('category')),p_task_type:type,p_city:city,p_pincode:pin,p_payment_per_worker:Number(v.get('pay')),p_workers_needed:Number(v.get('workers')),p_deadline:deadline.toISOString()});if(r.error)throw r.error;toast(r.data||'Task updated.');await refreshAll();}catch(err){console.error(err);toast(err.message||'Could not update task.');busy(b,false,label);}}
async function loadTaskSubmissions(taskId){const panel=$('#submissionPanel');if(!panel)return;try{const r=await db.from('task_submissions').select('id,worker_id,proof_description,proof_url,status,submitted_at,review_note').eq('task_id',taskId).order('submitted_at',{ascending:false});if(r.error)throw r.error;const rows=r.data||[];if(!rows.length){panel.innerHTML='<h3>Work submissions</h3><p>No work has been submitted yet.</p>';return;}const ids=[...new Set(rows.map(x=>x.worker_id))];const pr=await db.from('profiles').select('id,full_name').in('id',ids);if(pr.error)throw pr.error;const names=Object.fromEntries((pr.data||[]).map(x=>[x.id,x.full_name]));panel.innerHTML='<h3>Work submissions</h3>'+rows.map(x=>`<article class="dash-card" style="margin:12px 0"><h4>${esc(names[x.worker_id]||'Worker')}</h4><p><b>Status:</b> ${esc(x.status)}<br>${esc(x.proof_description)}${x.review_note?`<br><b>Review note:</b> ${esc(x.review_note)}`:''}</p>${x.proof_url?`<p><a href="${esc(x.proof_url)}" target="_blank" rel="noopener">Open submitted proof</a></p>`:''}${x.status==='submitted'?`<label>Review note (required if returning work)<textarea id="reviewNote-${esc(x.id)}" maxlength="1000" rows="2"></textarea></label><div class="task-action-row"><button class="btn primary" data-review-submission="${esc(x.id)}" data-decision="approved" type="button">Approve work</button><button class="small-btn danger-btn" data-review-submission="${esc(x.id)}" data-decision="rejected" type="button">Request changes</button></div>`:''}</article>`).join('');panel.querySelectorAll('[data-review-submission]').forEach(b=>b.addEventListener('click',()=>reviewSubmission(b.dataset.reviewSubmission,b.dataset.decision,b,taskId)));}catch(e){console.error(e);panel.innerHTML='<h3>Work submissions</h3><p>Could not load submissions.</p>';}}
async function reviewSubmission(id,decision,button,taskId){const note=$('#reviewNote-'+CSS.escape(id))?.value||'';if(decision==='rejected'&&!note.trim())return toast('Add a short reason so the worker knows what to fix.');const label=button.textContent;busy(button,true,label);try{const r=await db.rpc('review_task_submission',{p_submission_id:id,p_decision:decision,p_review_note:note});if(r.error)throw r.error;toast(r.data||'Review saved.');await loadTaskSubmissions(taskId);await loadDashboard();}catch(e){console.error(e);toast(e.message||'Could not save review.');busy(button,false,label);}}
async function rejectApplication(id,button,taskId){const label=button?.textContent||'Reject';busy(button,true,label);try{const r=await db.rpc('reject_task_application',{p_application_id:id});if(r.error)throw r.error;toast('Application rejected.');await loadApplicants(taskId);await loadDashboard();}catch(e){console.error(e);toast(e.message||'Could not reject application.');busy(button,false,label);}}
async function loadDashboard(){
 const customer=$('#customerActivity'),worker=$('#workerActivity'),msg=$('#dashboardMessage');if(!customer||!worker)return;
 if(!user){customer.textContent='Log in to view your posted tasks.';worker.textContent='Log in to view your applications.';if(msg)msg.textContent='Log in to view your activity.';return;}
 customer.textContent='Loading your tasks…';worker.textContent='Loading your applications…';
 try{
  const [tr,ar]=await Promise.all([db.from('tasks').select('*').eq('customer_id',user.id).order('created_at',{ascending:false}),db.from('task_applications').select('id,task_id,status,created_at').eq('worker_id',user.id).order('created_at',{ascending:false})]);
  if(tr.error)throw tr.error;if(ar.error)throw ar.error;
  const mine=tr.data||[],apps=ar.data||[];
  customer.innerHTML=mine.length?`<p><b>${mine.length}</b> posted task(s)</p>`+mine.slice(0,15).map(t=>`<article class="dash-card task-management-card"><h3>${esc(t.title)}</h3><p>Status: <b>${esc(t.status)}</b></p><div class="task-action-row"><button class="small-btn" type="button" data-open-own-task="${esc(t.id)}">View details</button>${t.status==='draft'?'<button class="small-btn primary" type="button" data-pay-task="'+esc(t.id)+'">Pay & submit for review</button>':''}${['draft','pending_review','open'].includes(t.status)?'<button class="small-btn danger-btn" type="button" data-delete-own-task="'+esc(t.id)+'">Delete</button>':''}</div></article>`).join(''):'You have not posted any tasks yet.';
  if(!apps.length){worker.textContent='You have not applied for any tasks yet.';}
  else{
   const taskIds=[...new Set(apps.map(a=>a.task_id))];
   const [tasksRes,subRes,reviewRes]=await Promise.all([db.from('tasks').select('id,title,status,customer_id').in('id',taskIds),db.from('task_submissions').select('task_id,status,review_note').eq('worker_id',user.id).in('task_id',taskIds),db.from('reviews').select('task_id,reviewee_id').eq('reviewer_id',user.id).in('task_id',taskIds)]);
   if(tasksRes.error)throw tasksRes.error;if(subRes.error)throw subRes.error;if(reviewRes.error)throw reviewRes.error;
   const tm=Object.fromEntries((tasksRes.data||[]).map(t=>[t.id,t])),sm=Object.fromEntries((subRes.data||[]).map(x=>[x.task_id,x])),reviewed=new Set((reviewRes.data||[]).map(x=>x.task_id));
   worker.innerHTML=`<p><b>${apps.length}</b> application(s)</p>`+apps.slice(0,15).map(a=>{const t=tm[a.task_id]||{},sub=sm[a.task_id];return `<article class="dash-card task-management-card"><h3>${esc(t.title||'Task')}</h3><p>Application: <b>${esc(a.status)}</b><br>Task status: <b>${esc(t.status||'Unavailable')}</b>${sub?`<br>Submission: <b>${esc(sub.status)}</b>${sub.review_note?`<br>Review note: ${esc(sub.review_note)}`:''}`:''}</p>${a.status==='accepted'&&['assigned','in_progress'].includes(t.status)&&(!sub||sub.status==='rejected')?`<button class="btn primary" type="button" data-submit-work="${esc(a.task_id)}">Submit completed work</button>`:''}${a.status==='accepted'&&t.status==='completed'&&!reviewed.has(a.task_id)?`<button class="small-btn primary" type="button" data-rate-task="${esc(a.task_id)}" data-rate-user="${esc(t.customer_id)}" data-rate-name="the customer">Rate customer ★</button>`:a.status==='accepted'&&t.status==='completed'?'<p class="muted">Customer review submitted ✓</p>':''}</article>`;}).join('');
  }
  if(msg)msg.textContent='Your latest customer and worker activity.';
 }catch(e){console.error(e);customer.textContent='Could not load posted tasks.';worker.textContent='Could not load applications.';if(msg)msg.textContent='Some activity could not be loaded.';}
}
async function showSubmitWork(taskId){const r=await db.from('tasks').select('id,title').eq('id',taskId).maybeSingle();if(r.error||!r.data)return toast('Task could not be opened.');openModal(`<p class="eyebrow">TASK COMPLETION</p><h2 id="modalTitle">Submit your work</h2><p><b>${esc(r.data.title)}</b></p><form id="submitWorkForm"><label>Describe the completed work<textarea name="description" rows="5" minlength="10" maxlength="3000" required placeholder="Explain what you completed."></textarea></label><label>Proof link (optional)<input name="proof" type="url" maxlength="2000" placeholder="https://…"></label><button class="btn primary full-btn" type="submit">Submit for customer review</button></form>`);$('#submitWorkForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,v=new FormData(f),b=f.querySelector('[type=submit]'),label=b.textContent;busy(b,true,label);try{const q=await db.rpc('submit_task_work',{p_task_id:taskId,p_proof_description:String(v.get('description')).trim(),p_proof_url:String(v.get('proof')||'').trim()||null});if(q.error)throw q.error;toast('Work submitted for customer review.');closeModal();await loadDashboard();}catch(err){console.error(err);toast(err.message||'Could not submit work.');busy(b,false,label);}});}
async function cancelOwnTask(id,button){if(!user)return openAuth('login');if(!confirm('Cancel this task? It will be removed from the available task list, but its record will remain for safety and audit purposes.'))return;const label=button?.textContent||'Cancel task';busy(button,true,label);try{const r=await db.rpc('cancel_own_unassigned_task',{p_task_id:id});if(r.error)throw r.error;toast('Task cancelled.');await refreshAll();}catch(e){console.error(e);toast(e.message||'Could not cancel this task.');busy(button,false,label);}}
async function publishOwnTask(id,button){if(!user)return openAuth('login');if(!confirm('Make this task visible to workers so they can apply?'))return;const label=button?.textContent||'Open to workers';busy(button,true,label);try{const r=await db.rpc('publish_own_task',{p_task_id:id});if(r.error)throw r.error;toast('Task is now open to workers.');await refreshAll();}catch(e){console.error(e);toast(e.message||'Could not open this task.');busy(button,false,label);}}
async function deleteOwnTask(id,button){if(!user)return openAuth('login');if(!confirm('Delete this task permanently? Its pending applications will also be removed.'))return;const label=button?.textContent||'Delete';busy(button,true,label);try{const r=await db.rpc('delete_own_task',{p_task_id:id});if(r.error)throw r.error;toast('Task deleted.');await refreshAll();}catch(e){console.error(e);toast(e.message||'Could not delete this task.');busy(button,false,label);}}
async function refreshAll(){await Promise.all([loadDashboard(),loadTasks()]);}
function updateFee(){const pay=Math.max(0,Number($('#postForm')?.elements.namedItem('pay')?.value)||0),fee=pay*.04;if($('#baseDisplay'))$('#baseDisplay').textContent=money(pay);if($('#feeDisplay'))$('#feeDisplay').textContent=money(fee);if($('#totalDisplay'))$('#totalDisplay').textContent=money(pay+fee);}

async function lookupIndianPin(pin){
 const clean=String(pin||'').trim();
 if(!/^[1-9][0-9]{5}$/.test(clean))throw new Error('Enter a valid six-digit Indian PIN code.');
 const response=await fetch('https://api.postalpincode.in/pincode/'+clean,{headers:{Accept:'application/json'}});
 if(!response.ok)throw new Error('Postal verification is temporarily unavailable. Try again.');
 const result=await response.json(),offices=result?.[0]?.Status==='Success'?result[0].PostOffice||[]:[];
 if(!offices.length)throw new Error('This PIN code was not found in postal records.');
 return {offices,district:offices[0].District||'',state:offices[0].State||'',city:offices[0].Block||offices[0].District||''};
}
async function createVerifiedTaskDraft(payload){
 const {data,error}=await db.functions.invoke('create-task-draft',{body:payload});
 if(error){let message=error.message;try{const detail=await error.context.json();message=detail.error||message;}catch{}throw new Error(message);}
 if(data?.error)throw new Error(data.error);
 if(!data?.task_id)throw new Error('The server did not confirm the task draft.');
 return data;
}
function setupLocationTools(){
 const pin=$('#pinInput'),status=$('#locationStatus'),office=$('#postOfficeInput'),city=$('#cityInput'),district=$('#districtInput'),state=$('#stateInput');
 const show=message=>{if(status)status.textContent=message;};
 let request=0;
 pin?.addEventListener('input',()=>{
  request++;if(office){office.innerHTML='<option value="">Verifying PIN code…</option>';office.disabled=true;}
  [city,district,state].forEach(el=>{if(el)el.value='';});
  if($('#taskLatitude'))$('#taskLatitude').value='';if($('#taskLongitude'))$('#taskLongitude').value='';
  show(pin.value.length===6?'Verifying PIN code…':'Enter your six-digit PIN code.');
 });
 pin?.addEventListener('blur',async()=>{
  if(String($('#postType')?.value).toLowerCase()==='remote'||!pin.value.trim())return;
  const current=++request;
  try{
   const found=await lookupIndianPin(pin.value);if(current!==request)return;
   if(city)city.value=found.city;if(district)district.value=found.district;if(state)state.value=found.state;
   if(office){
    office.innerHTML=found.offices.map((o,i)=>'<option value="'+esc(o.Name)+'" '+(i===0?'selected':'')+'>'+esc(o.Name)+(o.BranchType?' · '+esc(o.BranchType):'')+'</option>').join('');
    office.disabled=false;
   }
   show('PIN verified. Select the correct post office if more than one is listed, then enter the exact area or address.');
  }catch(e){if(current!==request)return;show(e.message);if(office){office.innerHTML='<option value="">PIN not verified</option>';office.disabled=true;}}
 });
 $('#captureMapLocation')?.addEventListener('click',()=>{
  const btn=$('#captureMapLocation'),mapStatus=$('#mapLocationStatus');
  if(!navigator.geolocation){if(mapStatus)mapStatus.textContent='GPS is unavailable on this device.';return;}
  btn.disabled=true;if(mapStatus)mapStatus.textContent='Getting your precise location…';
  navigator.geolocation.getCurrentPosition(pos=>{
   $('#taskLatitude').value=String(pos.coords.latitude);$('#taskLongitude').value=String(pos.coords.longitude);
   if(mapStatus)mapStatus.textContent='GPS location added. Accuracy approx. '+Math.round(pos.coords.accuracy)+' metres.';
   btn.disabled=false;
  },err=>{if(mapStatus)mapStatus.textContent=err.code===1?'Location permission denied. You can still enter the address manually.':'Could not get GPS location. Try again or enter the address manually.';btn.disabled=false;},{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
 });
}
function updateLocation(){
 const remote=String($('#postType')?.value||'').toLowerCase()==='remote';
 ['#pinField','#postOfficeField','#cityField','#districtField','#stateField','#houseField','#localityField','#landmarkField','#mapLocationField'].forEach(id=>{const el=$(id);if(el)el.style.display=remote?'none':'';});
 if(remote){
  ['#pinInput','#postOfficeInput','#cityInput','#districtInput','#stateInput','#houseInput','#localityInput','#landmarkInput','#taskLatitude','#taskLongitude'].forEach(id=>{const el=$(id);if(el)el.value='';});
 }
 ['#pinInput','#postOfficeInput','#localityInput'].forEach(id=>{const el=$(id);if(el)el.required=!remote;});
}
async function uploadTaskPhotos(taskId){
 const input=$('#taskPhotoInput'),files=Array.from(input?.files||[]);
 if(!files.length)return [];
 if(files.length>5)throw new Error('You can upload up to 5 task photos.');
 const allowed=['image/jpeg','image/png','image/webp'];const uploaded=[];
 for(const file of files){
  if(!allowed.includes(file.type))throw new Error('Only JPG, PNG and WebP images are allowed.');
  if(file.size>5*1024*1024)throw new Error('Each task photo must be 5 MB or smaller.');
 }
 for(const file of files){
  const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
  const path=taskId+'/'+user.id+'/'+crypto.randomUUID()+'.'+ext;
  const up=await db.storage.from('task-photos').upload(path,file,{contentType:file.type,upsert:false});
  if(up.error)throw up.error;
  const ins=await db.from('task_photos').insert({task_id:taskId,uploaded_by:user.id,storage_path:path,photo_kind:$('#taskPhotoKind')?.value||'work_area'});
  if(ins.error){await db.storage.from('task-photos').remove([path]);throw ins.error;}
  uploaded.push(path);
 }
 input.value='';const preview=$('#taskPhotoPreview');if(preview)preview.innerHTML='';
 return uploaded;
}
async function getTaskPhotoMarkup(taskId){
 const r=await db.from('task_photos').select('id,storage_path,caption,photo_kind').eq('task_id',taskId).order('created_at');
 if(r.error||!r.data?.length)return '';
 return '<div class="task-photo-gallery"><h3>Work area & reference photos</h3><div class="task-photo-grid">'+r.data.map(p=>{const u=db.storage.from('task-photos').getPublicUrl(p.storage_path).data.publicUrl;return '<a href="'+esc(u)+'" target="_blank" rel="noopener"><img loading="lazy" src="'+esc(u)+'" alt="Task reference photo"></a>';}).join('')+'</div><p class="muted">Photos are visual references. Confirm measurements, access and actual work conditions before agreeing to the task.</p></div>';
}

async function saveDraft(e){e.preventDefault();if(!user){toast('Please log in before saving a task.');return openAuth('login');}const f=e.currentTarget;if(!f.reportValidity())return;const b=f.querySelector('[type=submit]'),v=new FormData(f),title=String(v.get('title')||'').trim(),description=String(v.get('description')||'').trim(),category=String(v.get('category')||'').trim(),remote=String(v.get('type')||'Local').toLowerCase()==='remote',pin=String(v.get('pin')||'').trim(),locality=String(v.get('locality')||'').trim(),pay=Number(v.get('pay')),workers=Number(v.get('workers')),date=String(v.get('deadline')||'');if(!title||!description||!category)return toast('Complete all required task details.');if(!Number.isFinite(pay)||pay<=0||pay>1e7)return toast('Enter a valid payment amount.');if(!Number.isInteger(workers)||workers<1||workers>100)return toast('Workers needed must be between 1 and 100.'); if(!remote&&!locality)return toast('Enter your locality, area or a nearby landmark.');if(!remote&&!/^[1-9][0-9]{5}$/.test(pin))return toast('Enter a valid 6-digit PIN code.');const deadline=new Date(`${date}T23:59:59`);if(!date||Number.isNaN(deadline.getTime())||deadline.getTime()<=Date.now())return toast('The task deadline must be in the future.');const label=b?.textContent||'Save task as draft';busy(b,true,label);try{const made=await createVerifiedTaskDraft({title,description,category,task_type:remote?'remote':'local',pincode:remote?null:pin,post_office:remote?null:String(v.get('post_office')||'').trim(),house_details:remote?null:String(v.get('house_details')||'').trim(),locality:remote?null:locality,landmark:remote?null:String(v.get('landmark')||'').trim(),latitude:remote?null:(v.get('latitude')?Number(v.get('latitude')):null),longitude:remote?null:(v.get('longitude')?Number(v.get('longitude')):null),payment_per_worker:pay,workers_needed:workers,deadline:deadline.toISOString()});try{await uploadTaskPhotos(made.task_id);}catch(photoError){console.error(photoError);toast('Task saved, but photo upload failed: '+photoError.message);}f.reset();updateLocation();updateFee();toast('Task saved privately as a draft. It is not visible to workers.');await loadDashboard();}catch(err){console.error(err);toast(err.message||'Task could not be saved.');}finally{busy(b,false,label);}}
function showMoreMenu(){const adminLink=user?.app_metadata?.role==='admin'?'<a class="btn primary full-btn" href="admin.html">Admin panel →</a>':'';openModal(`<div class="more-menu"><p class="eyebrow">YOUR VEZLOO</p><h2 id="modalTitle">More options</h2><p class="muted">Everything else, kept neatly in one place.</p><div class="more-menu-grid">${adminLink}<a class="btn light full-btn" href="profile.html">My profile →</a><a class="btn light full-btn" href="notifications.html">Notifications →</a><a class="btn light full-btn" href="payments.html">Payments →</a><a class="btn light full-btn" href="disputes.html">Help with a task / disputes →</a><a class="btn light full-btn" href="verification.html">Verification →</a><a class="btn light full-btn" href="how-it-works.html">How VEZLOO works →</a><a class="btn light full-btn" href="contact.html">Contact & support →</a><a class="btn light full-btn" href="terms.html">Terms & conditions →</a><a class="btn light full-btn" href="privacy.html">Privacy policy →</a><a class="btn light full-btn" href="refund.html">Cancellation & refunds →</a></div><p class="muted">Support: raavibishnoi53@gmail.com</p></div>`);}
function setupTaskPhotoPreview(){const input=$('#taskPhotoInput'),preview=$('#taskPhotoPreview');if(!input||!preview)return;input.addEventListener('change',()=>{const files=Array.from(input.files||[]);if(files.length>5){toast('You can upload up to 5 photos.');input.value='';preview.innerHTML='';return;}if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024)){toast('Use JPG, PNG or WebP images up to 5 MB each.');input.value='';preview.innerHTML='';return;}preview.innerHTML='';files.forEach(file=>{const img=document.createElement('img');img.alt='Selected task photo preview';img.src=URL.createObjectURL(file);preview.appendChild(img);});});}
function addWhatsAppContact(){
 if(document.getElementById('vezlooWhatsAppContact'))return;
 const style=document.createElement('style');
 style.textContent='#vezlooWhatsAppContact{position:fixed;right:14px;bottom:18px;z-index:9998;width:38px;height:38px;display:flex;align-items:center;justify-content:center;padding:0;border-radius:50%;background:#176b45;color:#fff;text-decoration:none;box-shadow:0 3px 10px rgba(0,0,0,.16)}#vezlooWhatsAppContact:hover{background:#105536}#vezlooWhatsAppContact svg{width:18px;height:18px;fill:currentColor}#vezlooWhatsAppContact span{display:none}@media(max-width:600px){#vezlooWhatsAppContact{right:12px;bottom:88px;width:30px;height:30px}}';
 document.head.appendChild(style);
 const a=document.createElement('a');a.id='vezlooWhatsAppContact';a.href='https://wa.me/918572877529?text='+encodeURIComponent('Hello! Welcome to VEZLOO. How can we help you today? We are just a message away.');a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Contact VEZLOO on WhatsApp');
 a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.6 4.2 1.6 6L0 24l6.4-1.7a11.8 11.8 0 0 0 5.7 1.5h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.2-3.5-8.5ZM12.1 21.8a9.9 9.9 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.9 9.9 0 1 1 8.4 4.7Zm5.4-7.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.2-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5s-.7-1.6-1-2.2c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.1 3c.1.2 2 3.1 4.8 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4-.1-.1-.3-.2-.6-.3Z"/></svg><span>Contact us</span>';
 document.body.appendChild(a);
}
function setup(){addWhatsAppContact();document.addEventListener('click',e=>{const a=e.target.closest('[data-action]')?.dataset.action;if(a==='login')openAuth('login');if(a==='signup')openAuth('signup');if(a==='profile')showProfile();const view=e.target.closest('[data-view-profile]');if(view){showPublicProfile(view.dataset.viewProfile);return;}const rate=e.target.closest('[data-rate-task]');if(rate){openReviewForm(rate.dataset.rateTask,rate.dataset.rateUser,rate.dataset.rateName||'your work partner');return;}if(a==='logout')signOut();if(a==='more-menu')showMoreMenu();if(e.target.closest('[data-legal]')){const k=e.target.closest('[data-legal]').dataset.legal;showLegal(k);}const pub=e.target.closest('[data-publish-own-task]');if(pub){publishOwnTask(pub.dataset.publishOwnTask,pub);return;}const del=e.target.closest('[data-delete-own-task]');if(del){deleteOwnTask(del.dataset.deleteOwnTask,del);return;}const open=e.target.closest('[data-open-own-task]');if(open){openOwnTask(open.dataset.openOwnTask);return;}const submit=e.target.closest('[data-submit-work]');if(submit){showSubmitWork(submit.dataset.submitWork);return;}const pay=e.target.closest('[data-pay-task]');if(pay){window.location.href='post-task.html?retry='+encodeURIComponent(pay.dataset.payTask);return;}const id=e.target.closest('[data-task-id]')?.dataset.taskId;if(id)showTask(id);});$('#modalClose')?.addEventListener('click',closeModal);$('#modalBackdrop')?.addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal();});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});$('#postForm')?.addEventListener('submit',saveDraft);$('#postForm')?.addEventListener('input',e=>{if(e.target.name==='pay')updateFee();});$('#postType')?.addEventListener('change',updateLocation);['#searchInput','#typeFilter','#categoryFilter','#sortFilter'].forEach(s=>$(s)?.addEventListener(s==='#searchInput'?'input':'change',renderTasks));updateLocation();updateFee();setupTaskPhotoPreview();setupLocationTools();}
async function init(){if($('#year'))$('#year').textContent=new Date().getFullYear();setup();if(!window.supabase?.createClient){toast('Supabase library did not load.');return;}try{db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);const r=await db.auth.getSession();if(r.error)throw r.error;user=r.data.session?.user||null;if(user)await loadProfile();updateAuthButtons();await refreshAll();window.__vezlooReady=true;window.dispatchEvent(new Event('vezloo:ready'));db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;if(!user){profile=null;updateAuthButtons();refreshAll();return;}updateAuthButtons();Promise.resolve().then(async()=>{await loadProfile();await refreshAll();window.__vezlooReady=true;window.dispatchEvent(new Event('vezloo:ready'));});});}catch(e){console.error(e);toast('VEZLOO could not connect. Refresh the page.');}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                
