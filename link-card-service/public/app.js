const form = document.getElementById('form');
const urlInput = document.getElementById('url');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');
const cardEl = document.getElementById('card');
const cardImage = document.getElementById('card-image');
const cardSite = document.getElementById('card-site');
const cardTitle = document.getElementById('card-title');
const cardDesc = document.getElementById('card-desc');
const embedCode = document.getElementById('embed-code');
const copyBtn = document.getElementById('copy-btn');

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function buildEmbed(data) {
  return `<a href="${data.url}" target="_blank" rel="noopener noreferrer" style="display:block;max-width:480px;border:1px solid #e2e4e9;border-radius:12px;overflow:hidden;text-decoration:none;color:inherit;font-family:sans-serif;">
  ${data.image ? `<img src="${data.image}" alt="" style="width:100%;display:block;">` : ''}
  <div style="padding:12px 16px;">
    <p style="margin:0 0 4px;font-size:12px;color:#6b7280;">${escapeHtml(data.siteName)}</p>
    <h3 style="margin:0 0 6px;font-size:16px;">${escapeHtml(data.title)}</h3>
    <p style="margin:0;font-size:13px;color:#6b7280;">${escapeHtml(data.description)}</p>
  </div>
</a>`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  statusEl.hidden = false;
  statusEl.classList.remove('error');
  statusEl.textContent = '取得中...';
  resultEl.hidden = true;

  try {
    const res = await fetch(`/api/card?url=${encodeURIComponent(url)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'カードの生成に失敗しました');

    cardEl.href = data.url;
    cardImage.src = data.image || '';
    cardImage.style.display = data.image ? 'block' : 'none';
    cardSite.textContent = data.siteName;
    cardTitle.textContent = data.title;
    cardDesc.textContent = data.description;
    embedCode.value = buildEmbed(data);

    statusEl.hidden = true;
    resultEl.hidden = false;
  } catch (err) {
    statusEl.classList.add('error');
    statusEl.textContent = err.message;
  }
});

copyBtn.addEventListener('click', async () => {
  await navigator.clipboard.writeText(embedCode.value);
  copyBtn.textContent = 'コピーしました';
  setTimeout(() => (copyBtn.textContent = 'コピー'), 1500);
});
