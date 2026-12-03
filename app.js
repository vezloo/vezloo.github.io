
'use strict';

/* =========================================================
   VEZLOO — APPLICATION
   Supabase authentication, private profiles, live task feed,
   task submission, search, filters and fee calculation.

   Not included: payments, admin approval interface,
   worker applications, messaging, calls or payouts.
   Those require secure backend implementation.
========================================================= */

/* 1. SUPABASE CONFIGURATION */

const SUPABASE_URL = 'https://mucncwkpxqxykpzvxfjf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_qTjmmzWx-wmM9fAOWHkXfQ_zdBvdn7E';

let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let allTasks = [];
let toastTimer = null;
let authListenerRegistered = false;
let taskRequestNumber = 0;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const money = value =>
  '₹' + Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  });

/* 2. SAFE HELPERS */

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function showToast(message) {
  const element = $('#toast');
  if (!element) return;

  element.textContent = message;
  element.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    element.classList.remove('show');
  }, 4000);
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return 'Not specified';

  const date = new Date(value + (String(value).length === 10 ? 'T00:00:00' : ''));

  if (Number.isNaN(date.getTime())) return 'Not specified';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getTaskType(task) {
  return String(task.task_type || '').toLowerCase() === 'remote'
    ? 'Remote'
    : 'Local';
}

function getTaskLocation(task) {
  if (getTaskType(task) === 'Remote') {
    return 'Remote · Work from anywhere';
  }

  const city = task.city || 'Location not specified';
  const pin = task.pincode ? ` · ${task.pincode}` : '';

  return city + pin;
}

function setButtonLoading(button, loading, originalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? 'Please wait...' : originalText;
}

/* 3. NOTIFICATIONS AND MODALS */

function openModal(content) {
  const modalContent = $('#modalContent');
  const backdrop = $('#modalBackdrop');

  if (!modalContent || !backdrop) return;

  modalContent.innerHTML = content;
  backdrop.hidden = false;

  const closeButton = $('#modalClose');
  if (closeButton) closeButton.focus();
}

function closeModal() {
  const backdrop = $('#modalBackdrop');
  if (backdrop) backdrop.hidden = true;
}

/* 4. AUTHENTICATION UI */

function updateAuthButtons() {
  const actions = $('.top-actions');
  const mobileMenu = $('#mobileMenu');

  if (currentUser) {
    if (actions) {
      actions.innerHTML = `
        <button class="btn ghost" data-action="profile" type="button">
          My profile
        </button>
        <button class="btn primary" data-action="logout" type="button">
          Log out
        </button>
      `;
    }

    if (mobileMenu) {
      const firstButton = mobileMenu.querySelector('button[data-auth-menu="first"]')
        || mobileMenu.querySelector('button[data-action="login"]')
        || mobileMenu.querySelector('button[data-action="profile"]');

      const secondButton = mobileMenu.querySelector('button[data-auth-menu="second"]')
        || mobileMenu.querySelector('button[data-action="signup"]')
        || mobileMenu.querySelector('button[data-action="logout"]');

      if (firstButton) {
        firstButton.dataset.authMenu = 'first';
        firstButton.dataset.action = 'profile';
        firstButton.textContent = 'My Profile';
      }

      if (secondButton) {
        secondButton.dataset.authMenu = 'second';
        secondButton.dataset.action = 'logout';
        secondButton.textContent = 'Log Out';
      }
    }

  } else {
    if (actions) {
      actions.innerHTML = `
        <button class="btn ghost" data-action="login" type="button">
          Log in
        </button>
        <button class="btn primary" data-action="signup" type="button">
          Join VEZLOO
        </button>
      `;
    }

    if (mobileMenu) {
      const firstButton = mobileMenu.querySelector('button[data-auth-menu="first"]')
        || mobileMenu.querySelector('button[data-action="profile"]')
        || mobileMenu.querySelector('button[data-action="login"]');

      const secondButton = mobileMenu.querySelector('button[data-auth-menu="second"]')
        || mobileMenu.querySelector('button[data-action="logout"]')
        || mobileMenu.querySelector('button[data-action="signup"]');

      if (firstButton) {
        firstButton.dataset.authMenu = 'first';
        firstButton.dataset.action = 'login';
        firstButton.textContent = 'Log in';
      }

      if (secondButton) {
        secondButton.dataset.authMenu = 'second';
        secondButton.dataset.action = 'signup';
        secondButton.textContent = 'Create account';
      }
    }
  }
}

/* 5. PROFILE LOADING */

async function loadProfile() {
  if (!currentUser || !supabaseClient) {
    currentProfile = null;
    return null;
  }

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error) {
    console.error('Profile loading error:', error);
    currentProfile = null;
    return null;
  }

  currentProfile = data || null;
  return currentProfile;
}

/* 6. PROFILE WINDOW */

async function showProfile() {
  if (!currentUser) {
    openAuth('login');
    return;
  }

  if (!currentProfile) {
    await loadProfile();
  }

  const profile = currentProfile || {};
  const metadata = currentUser.user_metadata || {};

  openModal(`
    <p class="eyebrow">PRIVATE VEZLOO PROFILE</p>

    <h2 id="modalTitle">
      ${escapeHtml(profile.full_name || metadata.full_name || 'VEZLOO user')}
    </h2>

    <p><b>Email:</b>
      ${escapeHtml(profile.email || currentUser.email || 'Not provided')}
    </p>

    <p><b>Mobile:</b>
      ${escapeHtml(profile.mobile_number || metadata.mobile_number || 'Not provided')}
    </p>

    <p><b>Occupation:</b>
      ${escapeHtml(profile.occupation || metadata.occupation || 'Not provided')}
    </p>

    <p><b>City:</b>
      ${escapeHtml(profile.city || 'Not provided')}
    </p>

    <p class="form-foot">
      Your private profile details are not displayed in public task listings.
    </p>

    <button class="btn primary" id="profileLogout" type="button">
      Log out
    </button>
  `);

  const logoutButton = $('#profileLogout');

  if (logoutButton) {
    logoutButton.addEventListener('click', signOut);
  }
}

/* 7. LOGIN AND REGISTRATION */

function openAuth(mode = 'login') {
  if (!supabaseClient) {
    showToast('Connection is not ready. Refresh the page and try again.');
    return;
  }

  if (currentUser) {
    showProfile();
    return;
  }

  const signup = mode === 'signup';

  openModal(`
    <p class="eyebrow">VEZLOO ACCOUNT</p>

    <h2 id="modalTitle">
      ${signup ? 'Create your account' : 'Welcome back'}
    </h2>

    <p>
      ${signup
        ? 'One account can be used as both a customer and a worker.'
        : 'Log in to access your VEZLOO account.'}
    </p>

    <form id="authForm">

      ${signup ? `
        <label>
          Full name
          <input
            name="name"
            required
            maxlength="100"
            autocomplete="name"
          >
        </label>

        <label>
          Mobile number
          <input
            name="phone"
            type="tel"
            required
            maxlength="15"
            autocomplete="tel"
            placeholder="+91 9876543210"
          >
        </label>

        <label>
          Occupation (optional)
          <input
            name="occupation"
            maxlength="100"
            placeholder="Student, Farmer, Business owner"
          >
        </label>
      ` : ''}

      <label>
        Email address
        <input
          name="email"
          type="email"
          required
          autocomplete="email"
        >
      </label>

      <label>
        Password
        <input
          name="password"
          type="password"
          minlength="8"
          required
          autocomplete="${signup ? 'new-password' : 'current-password'}"
        >
      </label>

      <button class="btn primary full-btn" type="submit">
        ${signup ? 'Create account' : 'Log in'}
      </button>
    </form>

    <p class="form-foot">
      Your mobile number is stored in your private account profile.
      It is not shown on public task listings.
    </p>

    <button class="text-link" id="switchAuth" type="button">
      ${signup
        ? 'Already registered? Log in'
        : 'New to VEZLOO? Create an account'}
    </button>
  `);

  const formElement = $('#authForm');
  const switchButton = $('#switchAuth');

  if (switchButton) {
    switchButton.addEventListener('click', () => {
      openAuth(signup ? 'login' : 'signup');
    });
  }

  if (!formElement) return;

  formElement.addEventListener('submit', async event => {
    event.preventDefault();

    const button = formElement.querySelector('[type="submit"]');
    const form = new FormData(formElement);

    const email = String(form.get('email') || '')
      .trim()
      .toLowerCase();

    const password = String(form.get('password') || '');

    setButtonLoading(button, true, signup ? 'Create account' : 'Log in');

    try {
      if (signup) {
        const fullName = String(form.get('name') || '').trim();
        const phone = String(form.get('phone') || '').trim();
        const occupation = String(form.get('occupation') || '').trim();

        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              mobile_number: phone,
              occupation
            },
            emailRedirectTo: window.location.origin
          }
        });

        if (error) throw error;

        closeModal();

        if (data.session) {
          currentUser = data.user;
          await loadProfile();
          updateAuthButtons();
          showToast('Your VEZLOO account has been created.');
        } else {
          showToast(
            'Registration submitted. Check your email and confirm your account before logging in.'
          );
        }

      } else {
        const { data, error } =
          await supabaseClient.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        currentUser = data.user;
        await loadProfile();

        closeModal();
        updateAuthButtons();
        showToast('Welcome back to VEZLOO.');
      }

    } catch (error) {
      console.error('Authentication error:', error);

      showToast(error.message || 'Authentication failed.');

      setButtonLoading(
        button,
        false,
        signup ? 'Create account' : 'Log in'
      );
    }
  });
}

/* 8. LOGOUT */

async function signOut() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(error.message);
    return;
  }

  currentUser = null;
  currentProfile = null;

  updateAuthButtons();
  closeModal();

  showToast('You have logged out.');
}

/* 9. TASK DATA */

function normaliseTask(task) {
  return {
    id: task.id,
    title: task.title || 'Untitled task',
    description: task.description || '',
    category: task.category || 'Others',
    type: getTaskType(task),
    city: task.city || '',
    pin: task.pincode || '',
    pay: Number(task.payment_per_worker || 0),
    workers: Number(task.workers_needed || 1),
    deadline: task.deadline || '',
    createdAt: task.created_at || ''
  };
}

/* 10. LOAD APPROVED TASKS FROM SUPABASE */

async function loadTasks() {
  if (!supabaseClient) return;

  const requestNumber = ++taskRequestNumber;
  const grid = $('#taskGrid');

  if (grid) {
    grid.innerHTML = '<div class="empty">Loading available tasks...</div>';
  }

  try {
    const { data, error } = await supabaseClient
      .from('tasks')
      .select('*')
      .eq('admin_approved', true)
      .eq('status', 'open')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (requestNumber !== taskRequestNumber) return;

    allTasks = (data || []).map(normaliseTask);

    renderTasks();

    const note = $('.demo-note');
    if (note) {
      note.textContent =
        'Only approved and available VEZLOO tasks are shown here.';
    }

    const showMore = $('#showMore');
    if (showMore) showMore.hidden = true;

    const description = $('#tasks .section-head .muted');
    if (description) {
      description.textContent =
        'Browse available tasks posted by customers on VEZLOO.';
    }

  } catch (error) {
    console.error('Task loading error:', error);

    if (grid) {
      grid.innerHTML = `
        <div class="empty">
          We could not load tasks right now.
          Please refresh the page and try again.
          <br><br>
          <small>${escapeHtml(error.message || 'Database request failed.')}</small>
        </div>
      `;
    }
  }
}

/* 11. TASK SEARCH AND FILTERS */

function renderTasks() {
  const grid = $('#taskGrid');
  if (!grid) return;

  const query = ($('#searchInput')?.value || '')
    .trim()
    .toLowerCase();

  const type = $('#typeFilter')?.value || 'all';
  const category = $('#categoryFilter')?.value || 'all';
  const sort = $('#sortFilter')?.value || 'newest';

  let tasks = allTasks.filter(task => {
    const matchesType = type === 'all' || task.type === type;

    const matchesCategory =
      category === 'all' || task.category === category;

    const searchableText = [
      task.title,
      task.description,
      task.category,
      task.city,
      task.pin,
      task.type
    ].join(' ').toLowerCase();

    const matchesQuery = !query || searchableText.includes(query);

    return matchesType && matchesCategory && matchesQuery;
  });

  if (sort === 'pay-high') {
    tasks.sort((a, b) => b.pay - a.pay);
  } else if (sort === 'pay-low') {
    tasks.sort((a, b) => a.pay - b.pay);
  } else {
    tasks.sort((a, b) =>
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  }

  if (!tasks.length) {
    grid.innerHTML = `
      <div class="empty">
        No approved tasks are available right now.
        <br><br>
        Try another search or check again later.
      </div>
    `;
    return;
  }

  grid.innerHTML = tasks.map(task => `
    <article class="task-card">

      <div class="task-meta">
        <span class="pill ${task.type === 'Remote' ? 'remote' : ''}">
          ${escapeHtml(task.type.toUpperCase())}
        </span>

        <span class="muted">
          ${escapeHtml(task.category)}
        </span>
      </div>

      <h3>${escapeHtml(task.title)}</h3>

      <p>${escapeHtml(task.description)}</p>

      <div class="task-location">
        ⌖ ${escapeHtml(getTaskLocation({
          task_type: task.type.toLowerCase(),
          city: task.city,
          pincode: task.pin
        }))}
      </div>

      <div class="task-bottom">

        <div class="task-pay">
          ${money(task.pay)}
          <small>/ worker</small>
        </div>

        <button
          class="small-btn"
          data-task-id="${escapeHtml(task.id)}"
          type="button"
        >
          View task →
        </button>

      </div>
    </article>
  `).join('');
}

/* 12. TASK DETAILS */

function showTask(taskId) {
  const task = allTasks.find(
    item => String(item.id) === String(taskId)
  );

  if (!task) {
    showToast('This task is no longer available.');
    return;
  }

  openModal(`
    <p class="eyebrow">
      ${escapeHtml(task.type.toUpperCase())} TASK
    </p>

    <h2 id="modalTitle">
      ${escapeHtml(task.title)}
    </h2>

    <p>${escapeHtml(task.description)}</p>

    <p>
      <b>Location:</b>
      ${escapeHtml(getTaskLocation({
        task_type: task.type.toLowerCase(),
        city: task.city,
        pincode: task.pin
      }))}
      <br>

      <b>Category:</b>
      ${escapeHtml(task.category)}
      <br>

      <b>Workers needed:</b>
      ${escapeHtml(task.workers)}
      <br>

      <b>Deadline:</b>
      ${escapeHtml(formatDate(task.deadline))}
    </p>

    <h2>
      ${money(task.pay)}
      <small>per worker</small>
    </h2>

    <p>
      This task is listed as available.
      Worker applications and task acceptance are not enabled yet.
    </p>

    <button class="btn primary" id="taskCloseButton" type="button">
      Close
    </button>
  `);

  const closeButton = $('#taskCloseButton');

  if (closeButton) {
    closeButton.addEventListener('click', closeModal);
  }
}

/* 13. TASK FEE CALCULATOR */

function updateFee() {
  const form = $('#postForm');
  if (!form) return;

  const payInput = form.elements.namedItem('pay');
  const amount = Math.max(0, Number(payInput?.value) || 0);

  const fee = amount * 0.04;
  const total = amount + fee;

  if ($('#baseDisplay')) {
    $('#baseDisplay').textContent = money(amount);
  }

  if ($('#feeDisplay')) {
    $('#feeDisplay').textContent = money(fee);
  }

  if ($('#totalDisplay')) {
    $('#totalDisplay').textContent = money(total);
  }
}

/* 14. LOCAL AND REMOTE FIELDS */

function updateLocationFields() {
  const typeInput = $('#postType');
  if (!typeInput) return;

  const isRemote = typeInput.value === 'Remote';

  const cityField = $('#cityField');
  const pinField = $('#pinField');
  const cityInput = $('#cityInput');
  const pinInput = $('#pinInput');

  if (cityField) cityField.style.display = isRemote ? 'none' : 'flex';
  if (pinField) pinField.style.display = isRemote ? 'none' : 'flex';

  if (cityInput) {
    cityInput.required = !isRemote;
    if (isRemote) cityInput.value = '';
  }

  if (pinInput) {
    pinInput.required = !isRemote;
    if (isRemote) pinInput.value = '';
  }
}

/* 15. TASK SUBMISSION */

async function submitTask(event) {
  event.preventDefault();

  if (!currentUser) {
    showToast('Please log in before posting a task.');
    openAuth('login');
    return;
  }

  const form = event.currentTarget;
  const button = form.querySelector('[type="submit"]');

  if (!form.reportValidity()) return;

  const formData = new FormData(form);
  const isRemote = formData.get('type') === 'Remote';

  const title = String(formData.get('title') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const category = String(formData.get('category') || '').trim();
  const city = String(formData.get('city') || '').trim();
  const pin = String(formData.get('pin') || '').trim();
  const pay = Number(formData.get('pay'));
  const workers = Number(formData.get('workers'));
  const deadline = String(formData.get('deadline') || '');

  if (!title || !description || !category) {
    showToast('Please complete all required task details.');
    return;
  }

  if (!Number.isFinite(pay) || pay <= 0 || pay > 10000000) {
    showToast('Enter a valid payment amount.');
    return;
  }

  if (!Number.isInteger(workers) || workers < 1 || workers > 100) {
    showToast('Workers needed must be between 1 and 100.');
    return;
  }

  if (!isRemote && !/^[0-9]{6}$/.test(pin)) {
    showToast('Enter a valid 6-digit PIN code.');
    return;
  }

  if (!deadline || deadlin
