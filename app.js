
'use strict';

// VEZLOO SUPABASE CONNECTION
const SUPABASE_URL = 'https://mucncwkpxqxykpzvxfjf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qTjmmzWx-wmM9fAOWHkXfQ_zdBvdn7E';

let supabaseClient;
let currentUser = null;
let currentProfile = null;

const sampleTasks = [
  {id:1,title:'Help unload shop stock',type:'Local',category:'Loading & Unloading',city:'Sirsa, Haryana',pin:'125055',pay:700,workers:2,deadline:'2026-12-08',description:'Help unload and arrange packaged stock at a small shop.'},
  {id:2,title:'Organise product details in a spreadsheet',type:'Remote',category:'Others',city:'Remote · Work from anywhere',pin:'',pay:500,workers:1,deadline:'2026-12-09',description:'Organise product details in a spreadsheet.'},
  {id:3,title:'Farm assistance for harvesting',type:'Local',category:'Farm Work',city:'Dabwali, Haryana',pin:'125104',pay:1200,workers:3,deadline:'2026-12-10',description:'Seasonal farm assistance.'},
  {id:4,title:'Two-hour home cleaning help',type:'Local',category:'Cleaning',city:'Mohali, Punjab',pin:'160062',pay:800,workers:1,deadline:'2026-12-07',description:'General home cleaning assistance.'},
  {id:5,title:'Online product research',type:'Remote',category:'Research',city:'Remote · Work from anywhere',pin:'',pay:650,workers:1,deadline:'2026-12-11',description:'Research products and organise findings.'},
  {id:6,title:'Event setup assistance',type:'Local',category:'Event Help',city:'Patiala, Punjab',pin:'147001',pay:900,workers:4,deadline:'2026-12-12',description:'Help arrange chairs, tables and event materials.'},
  {id:7,title:'Deliver documents within the city',type:'Local',category:'Delivery',city:'Sirsa, Haryana',pin:'125055',pay:350,workers:1,deadline:'2026-12-06',description:'Pick up and deliver a sealed document packet.'},
  {id:8,title:'Assist at a retail shop for a day',type:'Local',category:'Shop Help',city:'Dabwali, Haryana',pin:'125104',pay:750,workers:1,deadline:'2026-12-13',description:'Help organise shelves and label products.'}
];

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const money = value => '₹' + Number(value || 0).toLocaleString('en-IN',{maximumFractionDigits:2});
let toastTimer;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g,char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
}

function toast(message) {
  const element = $('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'),3500);
}

function renderTasks() {
  const query = $('#searchInput').value.trim().toLowerCase();
  const type = $('#typeFilter').value;
  const category = $('#categoryFilter').value;
  const sort = $('#sortFilter').value;

  const tasks = sampleTasks.filter(task =>
    (type === 'all' || task.type === type) &&
    (category === 'all' || task.category === category) &&
    (!query || [task.title,task.description,task.category,task.city,task.pin].join(' ').toLowerCase().includes(query))
  );

  if (sort === 'pay-high') tasks.sort((a,b) => b.pay-a.pay);
  if (sort === 'pay-low') tasks.sort((a,b) => a.pay-b.pay);

  $('#taskGrid').innerHTML = tasks.length ? tasks.map(task => `
    <article class="task-card">
      <div class="task-meta">
        <span class="pill ${task.type === 'Remote' ? 'remote' : ''}">${task.type.toUpperCase()}</span>
        <span class="muted">${escapeHtml(task.category)}</span>
      </div>
      <h3>${escapeHtml(task.title)}</h3>
      <p>${escapeHtml(task.description)}</p>
      <div class="task-location">⌖ ${escapeHtml(task.city)} ${task.pin ? '· '+escapeHtml(task.pin) : ''}</div>
      <div class="task-bottom">
        <div class="task-pay">${money(task.pay)} <small>/ worker</small></div>
        <button class="small-btn" data-task="${task.id}" type="button">View task →</button>
      </div>
    </article>`).join('') :
    '<div class="empty">No matching tasks. Try changing your search or filters.</div>';

  $$('[data-task]').forEach(button =>
    button.addEventListener('click',() => showTask(Number(button.dataset.task)))
  );
}

function openModal(html) {
  $('#modalContent').innerHTML = html;
  $('#modalBackdrop').hidden = false;
  $('#modalClose').focus();
}

function closeModal() {
  $('#modalBackdrop').hidden = true;
}

function showTask(id) {
  const task = sampleTasks.find(item => item.id === id);
  if (!task) return;

  openModal(`
    <p class="eyebrow">${task.type} TASK · SAMPLE LISTING</p>
    <h2 id="modalTitle">${escapeHtml(task.title)}</h2>
    <p>${escapeHtml(task.description)}</p>
    <p><b>Location:</b> ${escapeHtml(task.city)} ${task.pin ? '· '+escapeHtml(task.pin) : ''}<br>
    <b>Category:</b> ${escapeHtml(task.category)}<br>
    <b>Workers needed:</b> ${task.workers}<br>
    <b>Deadline:</b> ${escapeHtml(task.deadline)}</p>
    <h2>${money(task.pay)} <small>per worker</small></h2>
    <p>This is an illustrative listing, not a verified job. Live task assignment is not connected yet.</p>
    <button class="btn primary" id="acceptDemo" type="button">Accept task (preview)</button>
  `);

  $('#acceptDemo').onclick = () => toast('Live task acceptance is not connected yet.');
}

// AUTHENTICATION
function auth(mode) {
  const signup = mode === 'signup';

  openModal(`
    <p class="eyebrow">VEZLOO ACCOUNT</p>
    <h2 id="modalTitle">${signup ? 'Create your account' : 'Welcome back'}</h2>
    <p>${signup ? 'One account can be used as both a customer and a worker.' : 'Sign in to access your account.'}</p>

    <form id="authForm">
      ${signup ? `
        <label>Full name
          <input name="name" required maxlength="100" autocomplete="name">
        </label>
        <label>Mobile number
          <input name="phone" type="tel" required maxlength="15" autocomplete="tel" placeholder="+91 9876543210">
        </label>
        <label>Occupation (optional)
          <input name="occupation" maxlength="100" placeholder="e.g. Student, Farmer, Business owner">
        </label>
      ` : ''}

      <label>Email address
        <input name="email" type="email" required autocomplete="email">
      </label>

      <label>Password
        <input name="password" type="password" minlength="8" required autocomplete="${signup ? 'new-password' : 'current-password'}">
      </label>

      <button class="btn primary full-btn" type="submit">
        ${signup ? 'Create account' : 'Log in'}
      </button>
    </form>

    <p class="form-foot">
      Your personal mobile number is stored in your private account profile.
      It is not displayed on public task listings.
    </p>

    <button class="text-link" id="switchAuth" type="button">
      ${signup ? 'Already registered? Log in' : 'New to VEZLOO? Create an account'}
    </button>
  `);

  $('#authForm').onsubmit = async event => {
    event.preventDefault();

    const button = event.currentTarget.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = 'Please wait...';

    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim().toLowerCase();
    const password = String(form.get('password'));

    try {
      if (signup) {
        const fullName = String(form.get('name')).trim();
        const phone = String(form.get('phone')).trim();
        const occupation = String(form.get('occupation') || '').trim();

        const {data,error} = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              mobile_number: phone,
              occupation: occupation
            },
            emailRedirectTo: window.location.origin
          }
        });

        if (error) throw error;

        if (data.session) {
          await loadProfile();
          closeModal();
          updateAuthButtons();
          toast('Your VEZLOO account has been created.');
        } else {
          closeModal();
          toast('Registration submitted. Check your email and confirm your account before logging in.');
        }

      } else {
        const {data,error} = await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        currentUser = data.user;
        await loadProfile();
        closeModal();
        updateAuthButtons();
        toast('Welcome back to VEZLOO.');
      }

    } catch (error) {
      toast(error.message || 'Authentication failed. Please try again.');
      button.disabled = false;
      button.textContent = signup ? 'Create account' : 'Log in';
    }
  };

  $('#switchAuth').onclick = () => auth(signup ? 'login' : 'signup');
}

// LOAD PRIVATE PROFILE
async function loadProfile() {
  if (!currentUser) return;

  const {data,error} = await supabaseClient
    .from('profiles')
    .select('id,full_name,email,mobile_number,occupation,city,pincode,bio,skills,account_status,created_at')
    .eq('id',currentUser.id)
    .single();

  if (error) {
    console.error('Profile loading error:',error);
    currentProfile = null;
    return;
  }

  currentProfile = data;
}

function updateAuthButtons() {
  const actions = $('.top-actions');
  const mobileMenu = $('#mobileMenu');

  if (currentUser) {
    if (actions) {
      actions.innerHTML = `
        <button class="btn ghost" data-action="profile">My profile</button>
        <button class="btn primary" data-action="logout">Log out</button>
      `;
    }

    if (mobileMenu) {
      const login = mobileMenu.querySelector('[data-action="login"]');
      const signup = mobileMenu.querySelector('[data-action="signup"]');

      if (login) {
        login.textContent = 'My Profile';
        login.dataset.action = 'profile';
      }

      if (signup) {
        signup.textContent = 'Log Out';
        signup.dataset.action = 'logout';
      }
    }

  } else {
    if (actions) {
      actions.innerHTML = `
        <button class="btn ghost" data-action="login">Log in</button>
        <button class="btn primary" data-action="signup">Join VEZLOO</button>
      `;
    }

    if (mobileMenu) {
      const profile = mobileMenu.querySelector('[data-action="profile"]');
      const logout = mobileMenu.querySelector('[data-action="logout"]');

      if (profile) {
        profile.textContent = 'Log in';
        profile.dataset.action = 'login';
      }

      if (logout) {
        logout.textContent = 'Create account';
        logout.dataset.action = 'signup';
      }
    }
  }
}
  const actions = $('.top-actions');
  if (!actions) return;

  if (currentUser) {
    actions.innerHTML = `
      <button class="btn ghost" data-action="profile">My profile</button>
      <button class="btn primary" data-action="logout">Log out</button>
    `;
  } else {
    actions.innerHTML = `
      <button class="btn ghost" data-action="login">Log in</button>
      <button class="btn primary" data-action="signup">Join VEZLOO</button>
    `;
  }
}

async function logout() {
  const {error} = await supabaseClient.auth.signOut();

  if (error) {
    toast(error.message);
    return;
  }

  currentUser = null;
  currentProfile = null;
  updateAuthButtons();
  closeModal();
  toast('You have logged out.');
}

function profile() {
  if (!currentUser) {
    auth('login');
    return;
  }

  if (!currentProfile) {
    toast('Your profile is loading. Please try again.');
    return;
  }

  openModal(`
    <p class="eyebrow">PRIVATE VEZLOO PROFILE</p>
    <h2 id="modalTitle">${escapeHtml(currentProfile.full_name)}</h2>
    <p><b>Email:</b> ${escapeHtml(currentProfile.email)}</p>
    <p><b>Mobile:</b> ${escapeHtml(currentProfile.mobile_number)}</p>
    <p><b>Occupation:</b> ${escapeHtml(currentProfile.occupation || 'Not provided')}</p>
    <p><b>City:</b> ${escapeHtml(currentProfile.city || 'Not provided')}</p>
    <p class="form-foot">These details are shown only to you in this profile view.</p>
    <button class="btn primary" id="profileLogout" type="button">Log out</button>
  `);

  $('#profileLogout').onclick = logout;
}

// FEE CALCULATOR
function updateFee() {
  const amount = Math.max(0,Number($('#postForm').elements.pay.value) || 0);
  const fee = amount * 0.04;

  $('#baseDisplay').textContent = money(amount);
  $('#feeDisplay').textContent = money(fee);
  $('#totalDisplay').textContent = money(amount + fee);
}

function updateLocationFields() {
  const isRemote = $('#postType').value === 'Remote';

  $('#cityField').style.display = isRemote ? 'none' : 'flex';
  $('#pinField').style.display = isRemote ? 'none' : 'flex';
  $('#cityInput').required = !isRemote;
  $('#pinInput').required = !isRemote;
}

// LIVE TASK SUBMISSION
async function submitTask(event) {
  event.preventDefault();

  if (!currentUser) {
    toast('Please log in before posting a task.');
    auth('login');
    return;
  }

  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  const isRemote = data.get('type') === 'Remote';

  const task = {
    customer_id: currentUser.id,
    title: String(data.get('title')).trim(),
    description: String(data.get('description')).trim(),
    category: String(data.get('category')),
    task_type: isRemote ? 'remote' : 'local',
    city: isRemote ? null : String(data.get('city')).trim(),
    pincode: isRemote ? null : String(data.get('pin')).trim(),
    payment_per_worker: Number(data.get('pay')),
    workers_needed: Number(data.get('workers')),
    deadline: data.get('deadline'),
    status: 'pending_review',
    admin_approved: false
  };

  button.disabled = true;
  button.textContent = 'Submitting...';

  try {
    const { error } = await supabaseClient
      .from('tasks')
      .insert(task);

    if (error) throw error;

    form.reset();
    updateFee();
    updateLocationFields();

    toast('Task submitted successfully. It is awaiting admin approval.');

  } catch (error) {
    console.error('Task submission error:', error);
    toast(error.message || 'Task submission failed.');
  } finally {
    button.disabled = false;
    button.innerHTML = 'Preview my task <span>→</span>';
  }
}

function initialise() {
  if (!window.supabase) {
    toast('Supabase library did not load. Check your internet connection.');
    return;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

  $('#postForm').addEventListener('input',updateFee);
  $('#postForm').addEventListener('change',updateFee);
  $('#postForm').addEventListener('submit',submitTask);
  $('#postType').addEventListener('change',updateLocationFields);

  $('#searchInput').addEventListener('input',renderTasks);
  ['typeFilter','categoryFilter','sortFilter'].forEach(id =>
    $('#' + id).addEventListener('change',renderTasks)
  );

  $('#showMore').onclick = () => toast('All sample listings are already displayed.');

  $('#menuToggle').onclick = () => {
    const menu = $('#mobileMenu');
    const isOpen = menu.classList.toggle('open');
    $('#menuToggle').setAttribute('aria-expanded',String(isOpen));
  };

  $('#mobileMenu').querySelectorAll('a,button').forEach(element =>
    element.addEventListener('click',() => {
      $('#mobileMenu').classList.remove('open');
      $('#menuToggle').setAttribute('aria-expanded','false');
    })
  );

  document.addEventListener('click',async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    if (button.dataset.action === 'login') auth('login');
    if (button.dataset.action === 'signup') auth('signup');
    if (button.dataset.action === 'profile') profile();
    if (button.dataset.action === 'logout') await logout();
  });

  $('#modalClose').onclick = closeModal;
  $('#modalBackdrop').addEventListener('click',event => {
    if (event.target.id === 'modalBackdrop') closeModal();
  });

  document.addEventListener('keydown',event => {
    if (event.key === 'Escape') closeModal();
  });

  const minDate = new Date();
  minDate.setDate(minDate.getDate()+1);
  $('#deadlineInput').min = minDate.toISOString().slice(0,10);
  $('#year').textContent = String(new Date().getFullYear());

  updateLocationFields();
  updateFee();
  renderTasks();

    // Restore an existing login session.
  supabaseClient.auth.getSession().then(async ({data, error}) => {
    if (error) {
      console.error(error);
      return;
    }

    currentUser = data.session?.user || null;

    if (currentUser) {
      await loadProfile();
    }

    updateAuthButtons();
  });

  // Keep the page updated when login state changes.
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;

    if (!currentUser) {
      currentProfile = null;
    }

    updateAuthButtons();
  });
}

document.addEventListener('DOMContentLoaded',initialise);
