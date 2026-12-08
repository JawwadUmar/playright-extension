import { siteConfig } from './config.js';

const root = document.documentElement;
const themeToggle = document.querySelector('.theme-toggle');
function syncTheme() {
  const dark = root.dataset.theme === 'dark';
  themeToggle.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  themeToggle.setAttribute('aria-pressed', String(dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? '#1a1b18' : '#f4f2ed';
}
themeToggle.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('locator-lens-theme', root.dataset.theme); } catch {}
  syncTheme();
});
syncTheme();

for (const el of document.querySelectorAll('[data-creator-name]')) el.textContent = siteConfig.creator;
for (const el of document.querySelectorAll('[data-repository]')) el.href = siteConfig.repository;
for (const el of document.querySelectorAll('[data-issues]')) el.href = `${siteConfig.repository}/issues`;
for (const el of document.querySelectorAll('[data-license]')) el.href = `${siteConfig.repository}/blob/main/LICENSE`;
for (const el of document.querySelectorAll('[data-social]')) {
  const url = siteConfig.socials[el.dataset.social];
  if (!url) continue;
  if (el.tagName === 'A') { el.href = url; continue; }
  const link = document.createElement('a');
  link.href = url;
  link.textContent = el.firstChild.textContent.trim();
  el.replaceWith(link);
}

// These three authored examples illustrate the extension's output; they do not
// inspect visitors' pages or load the extension's privileged code into the site.
const examples = {
  create: {
    tag: 'BUTTON', name: 'Create project',
    python: 'page.get_by_role("button",\n    name="Create project",\n    exact=True)',
    javascript: 'page.getByRole("button", {\n    name: "Create project",\n    exact: true })',
  },
  name: {
    tag: 'INPUT', name: 'Project name',
    python: 'page.get_by_label(\n    "Project name",\n    exact=True)',
    javascript: 'page.getByLabel(\n    "Project name",\n    { exact: true })',
  },
  settings: {
    tag: 'BUTTON', name: 'Workspace settings',
    python: 'page.get_by_role("button",\n    name="Workspace settings",\n    exact=True)',
    javascript: 'page.getByRole("button", {\n    name: "Workspace settings",\n    exact: true })',
  },
};
let activeTarget = 'create';
let language = 'python';
const code = document.querySelector('#locator-code');
const copyButton = document.querySelector('#copy-locator');
const copyLabel = copyButton.querySelector('span');
let copyTimer;
let statusTimer;

function renderLocator() {
  const example = examples[activeTarget];
  document.querySelector('#target-tag').textContent = example.tag;
  document.querySelector('#target-name').textContent = example.name;
  // Build syntax highlighting from text nodes, keeping user content out of HTML.
  const source = example[language];
  const tokens = source.split(/("[^"\n]*"|\bTrue\b|\btrue\b)/g);
  code.replaceChildren(...tokens.map(token => {
    if (!token.startsWith('"') && token !== 'True' && token !== 'true') return document.createTextNode(token);
    const span = document.createElement('span');
    span.className = token.startsWith('"') ? 'syntax-string' : 'syntax-value';
    span.textContent = token;
    return span;
  }));
  clearTimeout(copyTimer);
  copyLabel.textContent = 'Copy locator';
  for (const target of document.querySelectorAll('[data-demo-target]')) target.classList.toggle('is-inspected', target.dataset.demoTarget === activeTarget);
}
for (const target of document.querySelectorAll('[data-demo-target]')) {
  const inspect = () => { activeTarget = target.dataset.demoTarget; renderLocator(); };
  target.addEventListener('pointerenter', inspect);
  target.addEventListener('focus', inspect);
  target.addEventListener('click', inspect);
}
for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => {
    language = button.dataset.language;
    for (const other of document.querySelectorAll('[data-language]')) other.setAttribute('aria-pressed', String(other === button));
    renderLocator();
  });
}
function announce(message) {
  const status = document.querySelector('#status-message');
  clearTimeout(statusTimer);
  status.textContent = message;
  status.classList.add('is-visible');
  statusTimer = setTimeout(() => status.classList.remove('is-visible'), 3500);
}
copyButton.addEventListener('click', async () => {
  const value = examples[activeTarget][language];
  try {
    await navigator.clipboard.writeText(value);
    copyLabel.textContent = 'Copied!';
    announce(`${language === 'python' ? 'Python' : 'JavaScript'} locator copied.`);
    copyTimer = setTimeout(() => { copyLabel.textContent = 'Copy locator'; }, 2200);
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    announce('Select and copy the highlighted locator with your device’s copy command.');
  }
});
renderLocator();
