'use strict';

const sampleTasks = [
  {id:1,title:'Help unload shop stock',type:'Local',category:'Loading & Unloading',city:'Sirsa, Haryana',pin:'125055',pay:700,workers:2,deadline:'2026-12-08',description:'Help unload and arrange packaged stock at a small shop. Careful handling and punctuality are required.'},
  {id:2,title:'Organise product details in a spreadsheet',type:'Remote',category:'Others',city:'Remote · Work from anywhere',pin:'',pay:500,workers:1,deadline:'2026-12-09',description:'Organise product details in a provided spreadsheet and check for duplicate rows. Data-entry work is listed under Others.'},
  {id:3,title:'Farm assistance for harvesting',type:'Local',category:'Farm Work',city:'Dabwali, Haryana',pin:'125104',pay:1200,workers:3,deadline:'2026-12-10',description:'Seasonal farm assistance. Work hours and tools will be agreed with the customer.'},
  {id:4,title:'Two-hour home cleaning help',type:'Local',category:'Cleaning',city:'Mohali, Punjab',pin:'160062',pay:800,workers:1,deadline:'2026-12-07',description:'General home cleaning assistance for approximately two hours.'},
  {id:5,title:'Online product research',type:'Remote',category:'Research',city:'Remote · Work from anywhere',pin:'',pay:650,workers:1,deadline:'2026-12-11',description:'Research a list of products and organise findings in a simple document.'},
  {id:6,title:'Event setup assistance',type:'Local',category:'Event Help',city:'Patiala, Punjab',pin:'147001',pay:900,workers:4,deadline:'2026-12-12',description:'Help arrange chairs, tables and basic event materials before the event.'},
  {id:7,title:'Deliver documents within the city',type:'Local',category:'Delivery',city:'Sirsa, Haryana',pin:'125055',pay:350,workers:1,deadline:'2026-12-06',description:'Pick up and deliver a sealed document packet to a nearby address.'},
  {id:8,title:'Assist at a retail shop for a day',type:'Local',category:'Shop Help',city:'Dabwali, Haryana',pin:'125104',pay:750,workers:1,deadline:'2026-12-13',description:'Help organise shelves, label products and assist with basic shop tasks.'}
];

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const money = value => '₹' + Number(value || 0).toLocaleString('en-IN', {maximumFractionDigits:2});
let toastTimer;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
}

function toast(message) {
  const element = $('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 2800);
}

function renderTasks() {
  const query = $('#searchInput').value.trim().toLowerCase();
  const type = $('#typeFilter').value;
  const category = $('#categoryFilter').value;
  const sort = $('#sortFilter').value;

  const tasks = sampleTasks.filter(task =>
    (type === 'all' || task.type === type) &&
    (category === 'all' || task.category === category) &&
    (!query || [task.title, task.description, task.category, task.city, task.pin].join(' ').toLowerCase().includes(query))
  );

  if (sort === 'pay-high') tasks.sort((a,b) => b.pay-a.pay);
  if (sort === 'pay-low') tasks.sort((a,b) => a.pay-b.pay);

  $('#taskGrid').innerHTML = tasks.length ? tasks.map(task => `
    <article class="task-card">
      <div class="task-meta"><span class="pill ${task.type === 'Remote' ? 'remote' : ''}">${task.type.toUpperCase()}</span><span class="muted">${escapeHtml(task.category)}</span></div>
      <h3>${escapeHtml(task.title)}</h3><p>${escapeHtml(task.description)}</p>
      <div class="task-location">⌖ ${escapeHtml(task.city)} ${task.pin ? '· ' + escapeHtml(task.pin) : ''}</div>
      <div class="task-bottom"><div class="task-pay">${money(task.pay)} <small>/ worker</small></div><button class="small-btn" data-task="${task.id}" type="button">View task →</button></div>
    </article>`).join('') : '<div class="empty">No matching tasks. Try changing your search or filters.</div>';

  $$('[data-task]').forEach(button => button.addEventListener('click', () => showTask(Number(button.dataset.task))));
}

function openModal(html) {
  $('#modalContent').innerHTML = html;
  $('#modalBackdrop').hidden = false;
  const closeButton = $('#modalClose');
  if (closeButton) closeButton.focus();
}
function closeModal() { $('#modalBackdrop').hidden = true; }

function showTask(id) {
  const task = sampleTasks.find(item => item.id === id);
  if (!task) return;
  openModal(`
    <p class="eyebrow">${task.type} TASK · SAMPLE LISTING</p>
    <h2 id="modalTitle">${escapeHtml(task.title)}</h2><p>${escapeHtml(task.description)}</p>
    <p><b>Location:</b> ${escapeHtml(task.city)} ${task.pin ? '· ' + escapeHtml(task.pin) : ''}<br>
    <b>Category:</b> ${escapeHtml(task.category)}<br><b>Workers needed:</b> ${task.workers}<br><b>Deadline:</b> ${escapeHtml(task.deadline)}</p>
    <h2>${money(task.pay)} <small style="font:500 12px 'DM Sans'">per worker</small></h2>
    <p>This is an illustrative listing, not a verified job. Task acceptance is disabled until accounts, task validation and secure assignment are connected.</p>
    <button class="btn primary" id="acceptDemo" type="button">Accept task (preview)</button>`);
  $('#acceptDemo').onclick = () => toast('Preview only: sign-in and secure task assignment are not connected yet.');
}

function auth(mode) {
  const signup = mode === 'signup';
  openModal(`
    <p class="eyebrow">VEZLOO ACCOUNT</p><h2 id="modalTitle">${signup ? 'Create your account' : 'Welcome back'}</h2>
    <p>${signup ? 'One account can be used as both a customer and a worker.' : 'Sign in to access your work and profile.'}</p>
    <form id="authForm">
      ${signup ? '<label>Full name<input name="name" required autocomplete="name"></label>' : ''}
      <label>Email address<input name="email" type="email" required autocomplete="email"></label>
      <label>Password<input name="password" type="password" minlength="8" required autocomplete="${signup ? 'new-password' : 'current-password'}"></label>
      ${signup ? '<label>Mobile number (optional)<input name="phone" type="tel" autocomplete="tel"></label>' : ''}
      <button class="btn primary" type="submit">${signup ? 'Create account' : 'Log in'}</button>
    </form>
    <p class="form-foot">Preview interface only. Authentication is not connected. Your details are not sent or saved.</p>
    <button class="text-link" id="switchAuth" type="button">${signup ? 'Already registered? Log in' : 'New to VEZLOO? Create an account'}</button>`);
  $('#authForm').onsubmit = event => {
    event.preventDefault();
    toast('Authentication is not connected. Your details were not sent or saved.');
  };
  $('#switchAuth').onclick = () => auth(signup ? 'login' : 'signup');
}

function profile() {
  openModal(`
    <p class="eyebrow">YOUR VEZLOO PROFILE</p><h2 id="modalTitle">Profile preview</h2>
    <p>Your customer and worker roles will share one profile. You will be able to add your name, city, skills, profile photo and preferred work types after signup is connected.</p>
    <button class="btn primary" id="profileSignup" type="button">Create account</button>`);
  $('#profileSignup').onclick = () => auth('signup');
}

function updateFee() {
  const payInput = $('#postForm').elements.pay;
  const amount = Math.max(0, Number(payInput.value) || 0);
  const customerFee = amount * 0.04;
  $('#baseDisplay').textContent = money(amount);
  $('#feeDisplay').textContent = money(customerFee);
  $('#totalDisplay').textContent = money(amount + customerFee);
}

function updateLocationFields() {
  const isRemote = $('#postType').value === 'Remote';
  $('#cityField').style.display = isRemote ? 'none' : 'flex';
  $('#pinField').style.display = isRemote ? 'none' : 'flex';
  $('#cityInput').required = !isRemote;
  $('#pinInput').required = !isRemote;
}

function submitTask(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const type = form.get('type');
  const pay = Number(form.get('pay'));
  const workers = Number(form.get('workers'));
  const deadline = form.get('deadline');
  const pin = String(form.get('pin') || '');

  if (type === 'Local' && !/^\d{6}$/.test(pin)) {
    toast('Enter a valid 6-digit PIN code.');
    return;
  }
  if (pay <= 0 || workers < 1 || workers > 100) {
    toast('Check the payment and worker count.');
    return;
  }
  const selectedDeadline = new Date(deadline + 'T23:59:59');
  const today = new Date();
  today.setHours(0,0,0,0);
  if (!deadline || selectedDeadline < today) {
    toast('Choose a valid deadline that is not in the past.');
    return;
  }

  const task = {
    title:form.get('title'), category:form.get('category'), type,
    description:form.get('description'),
    city:type === 'Remote' ? 'Remote · Work from anywhere' : form.get('city'),
    pin:type === 'Remote' ? '' : pin, pay, workers, deadline
  };

  openModal(`
    <p class="eyebrow">TASK PREVIEW · NOT PUBLISHED</p><h2 id="modalTitle">${escapeHtml(task.title)}</h2>
    <p>${escapeHtml(task.description)}</p>
    <p><b>Type:</b> ${task.type}<br><b>Category:</b> ${escapeHtml(task.category)}<br>
    <b>Location:</b> ${escapeHtml(task.city)} ${task.pin ? '· ' + escapeHtml(task.pin) : ''}<br>
    <b>Workers:</b> ${workers}<br><b>Deadline:</b> ${escapeHtml(deadline)}</p>
    <div class="fee-summary">
      <div><span>Task price per worker</span><b>${money(pay)}</b></div>
      <div><span>Customer platform fee (4%)</span><b>${money(pay * .04)}</b></div>
      <div class="total"><span>Customer total per worker before applicable taxes</span><b>${money(pay * 1.04)}</b></div>
      <p>Worker commission: ${money(pay * .03)} (3% of task price), deducted from worker payout after approved completion. Final tax invoices and payment rules require confirmation.</p>
    </div>
    <p>This is a local preview only. No task is saved, published or paid for. The live process will require verified payment and admin approval.</p>
    <button class="btn primary" id="closePreview" type="button">Close preview</button>`);
  $('#closePreview').onclick = closeModal;
}

function initialise() {
  $('#postForm').addEventListener('input', updateFee);
  $('#postForm').addEventListener('change', updateFee);
  $('#postForm').addEventListener('submit', submitTask);
  $('#postType').addEventListener('change', updateLocationFields);
  $('#searchInput').addEventListener('input', renderTasks);
  ['typeFilter','categoryFilter','sortFilter'].forEach(id => $('#' + id).addEventListener('change', renderTasks));
  $('#showMore').onclick = () => toast('All sample listings are already displayed.');
  $('#menuToggle').onclick = () => {
    const menu = $('#mobileMenu');
    const isOpen = menu.classList.toggle('open');
    $('#menuToggle').setAttribute('aria-expanded', String(isOpen));
  };
  $('#mobileMenu').querySelectorAll('a,button').forEach(element => element.addEventListener('click', () => {
    $('#mobileMenu').classList.remove('open');
    $('#menuToggle').setAttribute('aria-expanded','false');
  }));
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'login') auth('login');
    if (button.dataset.action === 'signup') auth('signup');
    if (button.dataset.action === 'profile') profile();
  });
  $('#modalClose').onclick = closeModal;
  $('#modalBackdrop').addEventListener('click', event => {
    if (event.target.id === 'modalBackdrop') closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
  });
  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  $('#deadlineInput').min = minDate.toISOString().slice(0,10);
  $('#year').textContent = String(new Date().getFullYear());
  updateLocationFields();
  updateFee();
  renderTasks();
}
document.addEventListener('DOMContentLoaded', initialise);
