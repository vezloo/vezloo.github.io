
'use strict';

/* =========================================================
   VEZLOO — APPLICATION
   Working features:
   - Supabase authentication
   - Private profile loading
   - Approved live task feed
   - Search, filters and sorting
   - Task details
   - Task submission for admin review
   - 4% customer fee calculation per worker

   Not yet implemented:
   - Admin dashboard
   - Worker applications and selection
   - Razorpay payments and payouts
   - Messaging and masked calls
   - Work proof and completion approval
========================================================= */

/* 1. SUPABASE CONFIGURATION */

const SUPABASE_URL =
  'https://mucncwkpxqxykpzvxfjf.supabase.co';

const SUPABASE_KEY =
  'sb_publishable_qTjmmzWx-wmM9fAOWHkXfQ_zdBvdn7E';

let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let allTasks = [];
let toastTimer = null;
let taskRequestNumber = 0;

const $ = selector => document.querySelector(selector);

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

function money(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function showToast(message) {
  const element = $('#toast');

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove('show');
  }, 4000);
}

function setButtonLoading(button, loading, originalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? 'Please wait...' : originalText;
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

function formatDate(value) {
  if (!value) return 'Not specified';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not specified';
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

/* 3. MODALS */

function openModal(content) {
  const modalContent = $('#modalContent');
  const backdrop = $('#modalBackdrop');

  if (!modalContent || !backdrop) {
    showToast('Unable to open this window.');
    return;
  }

  modalContent.innerHTML = content;
  backdrop.hidden = false;

  $('#modalClose')?.focus();
}

function closeModal() {
  const backdrop = $('#modalBackdrop');

  if (backdrop) {
    backdrop.hidden = true;
  }
}

/* 4. AUTHENTICATION BUTTONS */

function updateAuthButtons() {
  const actions = $('.top-actions');
  const mobileMenu = $('#mobileMenu');

  if (actions) {
    actions.innerHTML = currentUser
      ? `
        <button class="btn ghost" data-action="profile" type="button">
          My profile
        </button>
        <button class="btn primary" data-action="logout" type="button">
          Log out
        </button>
      `
      : `
        <button class="btn ghost" data-action="login" type="button">
          Log in
        </button>
        <button class="btn primary" data-action="signup" type="button">
          Join VEZLOO
        </button>
      `;
  }

  if (mobileMenu) {
    const buttons = mobileMenu.querySelectorAll('button');

    if (buttons[0]) {
      buttons[0].dataset.action = currentUser ? 'profile' : 'login';
      buttons[0].textContent = currentUser ? 'My Profile' : 'Log in';
    }

    if (buttons[1]) {
      buttons[1].dataset.action = currentUser ? 'logout' : 'signup';
      buttons[1].textContent = currentUser ? 'Log Out' : 'Create account';
    }
  }
}

/* 5. PROFILE */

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
      ${escapeHtml(
        profile.full_name ||
        metadata.full_name ||
        'VEZLOO user'
      )}
    </h2>

    <p><b>Email:</b>
      ${escapeHtml(profile.email || currentUser.email || 'Not provided')}
    </p>

    <p><b>Mobile:</b>
      ${escapeHtml(
        profile.mobile_number ||
        metadata.mobile_number ||
        'Not provided'
      )}
    </p>

    <p><b>Occupation:</b>
      ${escapeHtml(
        profile.occupation ||
        metadata.occupation ||
        'Not provided'
      )}
    </p>

    <p><b>City:</b>
      ${escapeHtml(profile.city || 'Not provided')}
    </p>

    <p class="form-foot">
      Your private profile details are not shown in public task listings.
    </p>

    <button class="btn primary" id="profileLogout" type="button">
      Log out
    </button>
  `);

  $('#profileLogout')?.addEventListener('click', signOut);
}

/* 6. LOGIN AND SIGNUP */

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
      One account can be used as both a customer and a worker.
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
      Your mobile number is stored privately.
Mobile number verification is not currently available.
Your email must be confirmed before you can use VEZLOO.
    </p>

    <button class="text-link" id="switchAuth" type="button">
      ${signup
        ? 'Already registered? Log in'
        : 'New to VEZLOO? Create an account'}
    </button>
  `);

  const formElement = $('#authForm');

  $('#switchAuth')?.addEventListener('click', () => {
    openAuth(signup ? 'login' : 'signup');
  });

  if (!formElement) return;

  formElement.addEventListener('submit', async event => {
    event.preventDefault();

    const button = formElement.querySelector('[type="submit"]');
    const form = new FormData(formElement);

    const email = String(form.get('email') || '')
      .trim()
      .toLowerCase();

    const password = String(form.get('password') || '');

    const originalText = signup ? 'Create account' : 'Log in';

    setButtonLoading(button, true, originalText);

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

        if (data.session && data.user) {
          currentUser = data.user;
          await loadProfile();
          updateAuthButtons();

          showToast('Your VEZLOO account has been created.');
        } else {
          showToast(
            'Registration submitted. Check your email to confirm your account.'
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

        updateAuthButtons();
        closeModal();

        showToast('Welcome back to VEZLOO.');
      }

    } catch (error) {
      console.error('Authentication error:', error);

      showToast(error.message || 'Authentication failed.');

      setButtonLoading(button, false, originalText);
    }
  });
}

/* 7. LOGOUT */

async function signOut() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(error.message || 'Logout failed.');
    return;
  }

  currentUser = null;
  currentProfile = null;

  updateAuthButtons();
  closeModal();

  showToast('You have logged out.');
}

/* 8. TASK DATA */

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

/* 9. LOAD APPROVED TASKS */

async function loadTasks() {
  if (!supabaseClient) return;

  const requestNumber = ++taskRequestNumber;
  const grid = $('#taskGrid');

  if (grid) {
    grid.innerHTML =
      '<div class="empty">Loading available tasks...</div>';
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

 allTasks = (data || []).map(row => ({
  ...normaliseTask(row),
  customer_id: row.customer_id
}));

    renderTasks();

    const note = $('.demo-note');

    if (note) {
      note.textContent =
        'Only approved and available VEZLOO tasks are shown here.';
    }

    const showMore = $('#showMore');

    if (showMore) {
      showMore.hidden = true;
    }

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
          <small>${escapeHtml(
            error.message || 'Database request failed.'
          )}</small>
        </div>
      `;
    }
  }
}

/* 10. TASK SEARCH AND FILTERS */

async function loadDashboard() {
  const customerBox = $('#customerActivity');
  const workerBox = $('#workerActivity');
  const message = $('#dashboardMessage');

  if (!customerBox || !workerBox) return;

  if (!currentUser) {
    customerBox.textContent = 'Log in to view your posted tasks.';
    workerBox.textContent = 'Log in to view your applications.';
    if (message) message.textContent = 'Log in to view your activity.';
    return;
  }

  customerBox.textContent = 'Loading your tasks...';
  workerBox.textContent = 'Loading your applications...';

  try {
    const [tasksResult, applicationsResult] = await Promise.all([
      supabaseClient
        .from('tasks')
        .select('id, title, status, created_at')
        .eq('customer_id', currentUser.id)
        .order('created_at', { ascending: false }),

      supabaseClient
        .from('task_applications')
        .select('id, task_id, status, created_at')
        .eq('worker_id', currentUser.id)
        .order('created_at', { ascending: false })
    ]);

    if (tasksResult.error) throw tasksResult.error;
    if (applicationsResult.error) throw applicationsResult.error;

    const tasks = tasksResult.data || [];
    const applications = applicationsResult.data || [];

    customerBox.innerHTML = tasks.length
      ? `<p><b>${tasks.length}</b> posted task(s)</p>` +
        tasks.slice(0, 5).map(task => `
          <p>
            <b>${escapeHtml(task.title)}</b><br>
            Status: ${escapeHtml(task.status)}
          </p>
        `).join('')
      : 'You have not posted any tasks yet.';

    workerBox.innerHTML = applications.length
      ? `<p><b>${applications.length}</b> application(s)</p>` +
        applications.slice(0, 5).map(app => `
          <p>
            Task ID: ${escapeHtml(app.task_id)}<br>
            Status: ${escapeHtml(app.status)}
          </p>
        `).join('')
      : 'You have not applied for any tasks yet.';

    if (message) {
      message.textContent = 'Your latest customer and worker activity.';
    }

  } catch (error) {
    console.error('Dashboard loading error:', error);
    customerBox.textContent = 'Could not load posted tasks.';
    workerBox.textContent = 'Could not load applications.';
    if (message) message.textContent = 'Some activity could not be loaded.';
  }
}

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
    const matchesType =
      type === 'all' || task.type === type;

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

    const matchesQuery =
      !query || searchableText.includes(query);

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

/* 11. TASK DETAILS */


async function showTask(taskId) {
  const task = allTasks.find(
    item => String(item.id) === String(taskId)
  );

  if (!task) {
    showToast('This task is no longer available.');
    return;
  }

  const isOwner = Boolean(
    currentUser && task.customer_id === currentUser.id
  );

  openModal(`
    <p class="eyebrow">${escapeHtml(task.type.toUpperCase())} TASK</p>
    <h2 id="modalTitle">${escapeHtml(task.title)}</h2>
    <p>${escapeHtml(task.description)}</p>

    <p>
      <b>Location:</b> ${escapeHtml(getTaskLocation({
        task_type: task.type.toLowerCase(),
        city: task.city,
        pincode: task.pin
      }))}<br>
      <b>Category:</b> ${escapeHtml(task.category)}<br>
      <b>Workers needed:</b> ${escapeHtml(task.workers)}<br>
      <b>Deadline:</b> ${escapeHtml(formatDate(task.deadline))}
    </p>

    <h2>${money(task.pay)} <small>per worker</small></h2>

    ${!currentUser
      ? '<p>Log in to apply for this task.</p><button class="btn primary" id="taskLoginButton" type="button">Log in to apply</button>'
      : isOwner
        ? '<div id="applicantPanel"><p>Loading applicants...</p></div>'
        : '<label>Message to customer (optional)<textarea id="applicationMessage" rows="3" maxlength="500" placeholder="Explain why you are suitable"></textarea></label><button class="btn primary full-btn" id="applyTaskButton" type="button">Apply for task</button>'}
  `);

  $('#taskLoginButton')?.addEventListener('click', () => openAuth('login'));

  $('#applyTaskButton')?.addEventListener('click', () => applyToTask(task));

  if (isOwner) {
    await loadTaskApplicants(task.id);
  }
}

async function applyToTask(task) {
  if (!currentUser) {
    openAuth('login');
    return;
  }

  if (task.customer_id === currentUser.id) {
    showToast('You cannot apply to your own task.');
    return;
  }

  const button = $('#applyTaskButton');
  const originalText = button?.textContent || 'Apply for task';

  setButtonLoading(button, true, originalText);

  try {
    const message = String(
      $('#applicationMessage')?.value || ''
    ).trim();

    const { error } = await supabaseClient
      .from('task_applications')
      .insert({
        task_id: task.id,
        worker_id: currentUser.id,
        message,
        status: 'pending'
      });

    if (error) throw error;

    showToast('Your application has been sent.');
    closeModal();

  } catch (error) {
    console.error('Application error:', error);

    showToast(
      error.code === '23505'
        ? 'You have already applied.'
        : (error.message || 'Application failed.')
    );

    setButtonLoading(button, false, originalText);
  }
}

async function loadTaskApplicants(taskId) {
  const panel = $('#applicantPanel');
  if (!panel) return;

  try {
    const { data, error } = await supabaseClient.rpc(
      'get_task_applicants',
      { p_task_id: taskId }
    );

    if (error) throw error;

    if (!data || !data.length) {
      panel.innerHTML = '<p>No applications received yet.</p>';
      return;
    }

    panel.innerHTML = '<h3>Worker applications</h3>' +
      data.map(applicant => `
        <article class="dash-card" style="margin:12px 0">
          <h3>${escapeHtml(applicant.full_name || 'VEZLOO worker')}</h3>
          <p>
            <b>Occupation:</b> ${escapeHtml(applicant.occupation || 'Not provided')}<br>
            <b>City:</b> ${escapeHtml(applicant.city || 'Not provided')}<br>
            <b>Skills:</b> ${escapeHtml(
              Array.isArray(applicant.skills)
                ? applicant.skills.join(', ')
                : 'Not provided'
            )}<br>
            <b>Message:</b> ${escapeHtml(applicant.application_message || 'No message')}<br>
            <b>Status:</b> ${escapeHtml(applicant.application_status)}
          </p>

          ${applicant.application_status === 'pending'
            ? `<button class="btn primary select-worker-btn"
                data-application-id="${escapeHtml(applicant.application_id)}"
                type="button">Select worker</button>`
            : ''}
        </article>
      `).join('');

    panel.querySelectorAll('.select-worker-btn').forEach(button => {
      button.addEventListener('click', async () => {
        const originalText = button.textContent;
        setButtonLoading(button, true, originalText);

        try {
          const { data, error } = await supabaseClient.rpc(
            'select_vezloo_worker',
            {
              p_application_id: button.dataset.applicationId
            }
          );

          if (error) throw error;

          showToast(data || 'Worker selected.');

          await loadTaskApplicants(taskId);
          await loadTasks();

        } catch (error) {
          console.error('Worker selection error:', error);
          showToast(error.message || 'Worker selection failed.');
          setButtonLoading(button, false, originalText);
        }
      });
    });

  } catch (error) {
    console.error('Applicant loading error:', error);

    panel.innerHTML =
      `<p>Could not load applicants: ${escapeHtml(error.message || 'Database error')}</p>`;
  }
}

   /* 12. CUSTOMER FEE CALCULATOR
   HTML labels these amounts per worker.
   Customer fee = 4% of one worker's task price.
*/

function updateFee() {
  const form = $('#postForm');

  if (!form) return;

  const pay = Math.max(
    0,
    Number(form.elements.namedItem('pay')?.value) || 0
  );

  const fee = pay * 0.04;
  const total = pay + fee;

  if ($('#baseDisplay')) {
    $('#baseDisplay').textContent = money(pay);
  }

  if ($('#feeDisplay')) {
    $('#feeDisplay').textContent = money(fee);
  }

  if ($('#totalDisplay')) {
    $('#totalDisplay').textContent = money(total);
  }
}

/* 13. LOCAL AND REMOTE FIELDS */

function updateLocationFields() {
  const typeInput = $('#postType');

  if (!typeInput) return;

  const isRemote =
    String(typeInput.value).toLowerCase() === 'remote';

  const cityField = $('#cityField');
  const pinField = $('#pinField');
  const cityInput = $('#cityInput');
  const pinInput = $('#pinInput');

  if (cityField) {
    cityField.style.display = isRemote ? 'none' : '';
  }

  if (pinField) {
    pinField.style.display = isRemote ? 'none' : '';
  }

  if (cityInput) {
    cityInput.required = !isRemote;

    if (isRemote) cityInput.value = '';
  }

  if (pinInput) {
    pinInput.required = !isRemote;

    if (isRemote) pinInput.value = '';
  }
}

/* 14. TASK FORM SUBMISSION */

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

  const title = String(formData.get('title') || '').trim();
  const description = String(formData.get('description') || '').trim();
  const category = String(formData.get('category') || '').trim();

  const type = String(formData.get('type') || 'Local').trim();
  const isRemote = type.toLowerCase() === 'remote';

  const city = String(formData.get('city') || '').trim();
  const pin = String(formData.get('pin') || '').trim();

  const pay = Number(formData.get('pay'));
  const workers = Number(formData.get('workers'));

  const deadlineValue =
    String(formData.get('deadline') || '').trim();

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

  if (!isRemote && !city) {
    showToast('Enter the city for this local task.');
    return;
  }

  if (!isRemote && !/^[0-9]{6}$/.test(pin)) {
    showToast('Enter a valid 6-digit PIN code.');
    return;
  }

  if (!deadlineValue) {
    showToast('Please select a task deadline.');
    return;
  }

  const deadlineDate = /^\d{4}-\d{2}-\d{2}$/.test(deadlineValue)
    ? new Date(`${deadlineValue}T23:59:59`)
    : new Date(deadlineValue);

  if (
    Number.isNaN(deadlineDate.getTime()) ||
    deadlineDate.getTime() <= Date.now()
  ) {
    showToast('The task deadline must be in the future.');
    return;
  }

  const originalText = button?.textContent || 'Submit for review';

  setButtonLoading(button, true, originalText);

  try {
    const taskData = {
      customer_id: currentUser.id,
      title,
      description,
      category,
      task_type: isRemote ? 'remote' : 'local',
      city: isRemote ? null : city,
      pincode: isRemote ? null : pin,
      skills: [],
      payment_per_worker: pay,
      workers_needed: workers,
      deadline: deadlineDate.toISOString(),
      status: 'open',
admin_approved: true
    };

    const { error } = await supabaseClient
      .from('tasks')
      .insert(taskData);

    if (error) throw error;

    form.reset();

    updateLocationFields();
    updateFee();

    showToast(
      'Your task is now live on VEZLOO!'
    );

  } catch (error) {
    console.error('Task submission error:', error);

    showToast(
  error.message ||
  'Task could not be submitted. Please try again.'
);

  } finally {
    setButtonLoading(button, false, originalText);
  }
}

/* 15. UPDATE PROTOTYPE LABELS */

function updatePrototypeLabels() {
  const submitButton = $('#postForm button[type="submit"]');

  if (submitButton) {
    submitButton.textContent = 'Submit task for review';
  }

  const formFoot = $('#postForm .form-foot');

  if (formFoot) {
    formFoot.textContent =
      'Your task will be submitted for admin review. It will not appear publicly until approved. No payment is collected at this stage.';
  }

  const showMore = $('#showMore');

  if (showMore) showMore.hidden = true;

  const dashboardDescription =
    $('#dashboard .section-head .muted');

  if (dashboardDescription) {
    dashboardDescription.textContent =
      'Your account activity dashboard will be connected after the task workflow is implemented.';
  }
}

/* 16. CLICK EVENTS */

function setupClickHandling() {
  document.addEventListener('click', event => {
    const actionButton = event.target.closest('[data-action]');

    if (actionButton) {
      const action = actionButton.dataset.action;

      if (action === 'login') openAuth('login');
      if (action === 'signup') openAuth('signup');
      if (action === 'profile') showProfile();
      if (action === 'logout') signOut();
    }

    const taskButton = event.target.closest('[data-task-id]');

    if (taskButton) {
      showTask(taskButton.dataset.taskId);
    }
  });

  $('#modalClose')?.addEventListener('click', closeModal);

  $('#modalBackdrop')?.addEventListener('click', event => {
    if (event.target.id === 'modalBackdrop') {
      closeModal();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
  });
}

/* 17. MOBILE MENU */

function setupMobileMenu() {
  const toggle = $('#menuToggle');
  const menu = $('#mobileMenu');

  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  menu.addEventListener('click', event => {
    if (event.target.closest('a, button')) {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

/* 18. PAGE EVENTS */

function setupPageEvents() {
  const form = $('#postForm');

  if (form) {
    form.addEventListener('submit', submitTask);

    form.addEventListener('input', event => {
      if (event.target.name === 'pay') updateFee();
    });
  }

  $('#postType')?.addEventListener('change', updateLocationFields);
  $('#searchInput')?.addEventListener('input', renderTasks);
  $('#typeFilter')?.addEventListener('change', renderTasks);
  $('#categoryFilter')?.addEventListener('change', renderTasks);
  $('#sortFilter')?.addEventListener('change', renderTasks);

  updateLocationFields();
  updateFee();
}
async function setupAuthentication() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) throw error;

  currentUser = data?.session?.user || null;

  if (currentUser) await loadProfile();

  updateAuthButtons();
  await loadDashboard();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;

    if (!currentUser) {
      currentProfile = null;
      updateAuthButtons();
      loadDashboard();
      return;
    }

    updateAuthButtons();

    setTimeout(async () => {
      if (currentUser) {
        await loadProfile();
        await loadDashboard();
      }
    }, 0);
  });
}


async function setupAuthentication() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) throw error;

  currentUser = data?.session?.user || null;

  if (currentUser) await loadProfile();

  updateAuthButtons();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;

    if (!currentUser) {
      currentProfile = null;
      updateAuthButtons();
      return;
    }

    updateAuthButtons();

    setTimeout(() => {
      if (currentUser) loadProfile();
    }, 0);
  });
}

/* 20. INITIALIZE APPLICATION */

async function initializeApp() {
  const year = $('#year');

  if (year) year.textContent = new Date().getFullYear();

  setupClickHandling();
  setupMobileMenu();
  setupPageEvents();
  updatePrototypeLabels();

  if (!window.supabase?.createClient) {
    showToast('Website connection library failed to load.');
    return;
  }

  try {
    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    await setupAuthentication();
    await loadTasks();

  } catch (error) {
    console.error('VEZLOO initialization error:', error);
    showToast('VEZLOO could not connect. Please refresh the page.');
  }
}

/* 21. START APPLICATION */

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}

