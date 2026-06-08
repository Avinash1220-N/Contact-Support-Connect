const form = document.getElementById('supportForm');
const fullName = document.getElementById('fullName');
const emailAddress = document.getElementById('emailAddress');
const message = document.getElementById('message');
const submitBtn = document.getElementById('submitBtn');
const resetBtn = document.getElementById('resetBtn');
const progressText = document.getElementById('progressText');
const messageCounter = document.getElementById('messageCounter');
const statusText = document.getElementById('formStatus');
const themeToggle = document.getElementById('themeToggle');
const modal = document.getElementById('successModal');
const closeModal = document.getElementById('closeModal');
const modalOk = document.getElementById('modalOk');

const fields = {
  name: {
    input: fullName,
    group: fullName.closest('.field-group'),
    feedback: document.getElementById('nameFeedback'),
    validate: validateName,
  },
  email: {
    input: emailAddress,
    group: emailAddress.closest('.field-group'),
    feedback: document.getElementById('emailFeedback'),
    validate: validateEmail,
  },
  message: {
    input: message,
    group: message.closest('.field-group'),
    feedback: document.getElementById('messageFeedback'),
    validate: validateMessage,
  },
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const namePattern = /\d/;
let submitTimer = null;
const draftStorageKey = 'supportconnect-draft';

function normalize(value) {
  return value.trim().replace(/\s+/g, ' ');
}

function validateName(value) {
  const cleaned = normalize(value);
  if (!cleaned) {
    return { valid: false, message: 'Full name is required.' };
  }
  if (cleaned.length < 3) {
    return { valid: false, message: 'Name must contain at least 3 characters.' };
  }
  if (cleaned.length > 50) {
    return { valid: false, message: 'Name must be 50 characters or fewer.' };
  }
  if (/^\d+$/.test(cleaned) || namePattern.test(cleaned) && !/[a-zA-Z]/.test(cleaned)) {
    return { valid: false, message: 'Name must include letters, not numbers only.' };
  }
  return { valid: true, message: 'Valid input.' };
}

function validateEmail(value) {
  const cleaned = value.trim();
  if (!cleaned) {
    return { valid: false, message: 'Email address is required.' };
  }
  if (!emailPattern.test(cleaned)) {
    return { valid: false, message: 'Please enter a valid email address.' };
  }
  return { valid: true, message: 'Valid input.' };
}

function validateMessage(value) {
  const cleaned = value.trim();
  if (!cleaned) {
    return { valid: false, message: 'Message is required.' };
  }
  if (cleaned.length < 20) {
    return { valid: false, message: 'Message must be at least 20 characters.' };
  }
  if (cleaned.length > 500) {
    return { valid: false, message: 'Message must be 500 characters or fewer.' };
  }
  return { valid: true, message: 'Valid input.' };
}

function updateFieldState(key, options = { touched: true }) {
  const field = fields[key];
  const result = field.validate(field.input.value);
  const isEmpty = field.input.value.trim().length === 0;

  field.group.classList.remove('valid', 'invalid');
  if (options.touched || !isEmpty) {
    field.input.setAttribute('aria-invalid', String(!result.valid));
  } else {
    field.input.removeAttribute('aria-invalid');
  }
  if (options.touched || !isEmpty) {
    field.group.classList.add(result.valid ? 'valid' : 'invalid');
    field.feedback.textContent = result.message;
  } else {
    field.feedback.textContent = '';
  }

  if (key === 'message') {
    updateCounter();
  }

  updateProgress();
  return result;
}

function updateCounter() {
  const count = message.value.length;
  messageCounter.textContent = `${count} / 500`;
}

function updateProgress() {
  const results = [
    fields.name.validate(fullName.value).valid,
    fields.email.validate(emailAddress.value).valid,
    fields.message.validate(message.value).valid,
  ];
  const completion = Math.round((results.filter(Boolean).length / results.length) * 100);
  progressText.textContent = `${completion}%`;
}

function markAllFields() {
  return {
    name: updateFieldState('name', { touched: true }),
    email: updateFieldState('email', { touched: true }),
    message: updateFieldState('message', { touched: true }),
  };
}

function openModal() {
  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  modalOk.focus();
}

function closeModalPopup() {
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  submitBtn.focus();
}

function resetFormState() {
  form.reset();
  fullName.value = '';
  emailAddress.value = '';
  message.value = '';
  Object.values(fields).forEach((field) => {
    field.group.classList.remove('valid', 'invalid');
    field.feedback.textContent = '';
  });
  statusText.textContent = '';
  updateCounter();
  updateProgress();
  saveDraft();
}

function setSubmittingState(isSubmitting) {
  submitBtn.disabled = isSubmitting;
  submitBtn.textContent = isSubmitting ? 'Submitting...' : 'Submit Request';
}

function getThemePreference() {
  const stored = localStorage.getItem('supportconnect-theme');
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.checked = theme === 'dark';
  localStorage.setItem('supportconnect-theme', theme);
}

function saveDraft() {
  localStorage.setItem(
    draftStorageKey,
    JSON.stringify({
      fullName: fullName.value,
      emailAddress: emailAddress.value,
      message: message.value,
    }),
  );
}

function restoreDraft() {
  try {
    const savedDraft = JSON.parse(localStorage.getItem(draftStorageKey) || '{}');
    fullName.value = savedDraft.fullName || '';
    emailAddress.value = savedDraft.emailAddress || '';
    message.value = savedDraft.message || '';
  } catch {
    localStorage.removeItem(draftStorageKey);
  }
}

Object.entries(fields).forEach(([key, field]) => {
  field.input.addEventListener('input', () => {
    updateFieldState(key, { touched: true });
    saveDraft();
  });
  field.input.addEventListener('blur', () => updateFieldState(key, { touched: true }));
});

message.addEventListener('input', updateCounter);

themeToggle.addEventListener('change', () => {
  applyTheme(themeToggle.checked ? 'dark' : 'light');
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const results = markAllFields();
  const allValid = Object.values(results).every(Boolean);

  if (!allValid) {
    statusText.textContent = 'Please fix the highlighted fields.';
    return;
  }

  statusText.textContent = '';
  setSubmittingState(true);

  clearTimeout(submitTimer);
  submitTimer = window.setTimeout(() => {
    setSubmittingState(false);
    openModal();
    resetFormState();
    statusText.textContent = 'Support request submitted successfully!';
    localStorage.removeItem(draftStorageKey);
  }, 2000);
});

resetBtn.addEventListener('click', () => {
  clearTimeout(submitTimer);
  setSubmittingState(false);
  resetFormState();
  localStorage.removeItem(draftStorageKey);
});

closeModal.addEventListener('click', closeModalPopup);
modalOk.addEventListener('click', closeModalPopup);
modal.addEventListener('click', (event) => {
  if (event.target === modal) {
    closeModalPopup();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modal.classList.contains('show')) {
    closeModalPopup();
  }
});

applyTheme(getThemePreference());
restoreDraft();
updateCounter();
updateProgress();
Object.keys(fields).forEach((key) => updateFieldState(key, { touched: false }));
