const express = require('express');
const path = require('path');
const dns = require('dns').promises;
const net = require('net');
const cheerio = require('cheerio');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

const FETCH_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function isPrivateIp(ip) {
  if (net.isIP(ip) === 4) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (lower.startsWith('fe80')) return true;
  return false;
}

async function assertPublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http/https URLs are allowed');
  }
  const hostname = parsed.hostname;
  if (hostname === 'localhost') throw new Error('Refusing to fetch local address');
  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error('Could not resolve host');
  }
  for (const { address } of addresses) {
    if (isPrivateIp(address)) {
      throw new Error('Refusing to fetch private/internal address');
    }
  }
  return parsed;
}

function absolutize(maybeUrl, base) {
  if (!maybeUrl) return null;
  try {
    return new URL(maybeUrl, base).toString();
  } catch {
    return null;
  }
}

async function fetchMetadata(targetUrl) {
  const cached = cache.get(targetUrl);
  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  const parsed = await assertPublicUrl(targetUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(parsed.toString(), {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LinkCardBot/1.0; +https://example.com/bot)',
        Accept: 'text/html,application/xhtml+xml',
      },
      size: MAX_BODY_BYTES,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new Error(`Upstream responded with status ${res.status}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
    throw new Error('URL does not point to an HTML page');
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const finalUrl = res.url || parsed.toString();

  const meta = (name) =>
    $(`meta[property="${name}"]`).attr('content') ||
    $(`meta[name="${name}"]`).attr('content') ||
    null;

  const title =
    meta('og:title') || meta('twitter:title') || $('title').first().text().trim() || finalUrl;

  const description =
    meta('og:description') ||
    meta('twitter:description') ||
    meta('description') ||
    '';

  let image =
    meta('og:image:secure_url') ||
    meta('og:image') ||
    meta('twitter:image') ||
    $('link[rel="image_src"]').attr('href') ||
    null;
  image = absolutize(image, finalUrl);

  let favicon =
    $('link[rel="icon"]').attr('href') ||
    $('link[rel="shortcut icon"]').attr('href') ||
    '/favicon.ico';
  favicon = absolutize(favicon, finalUrl);

  const siteName = meta('og:site_name') || new URL(finalUrl).hostname;

  const data = {
    url: finalUrl,
    title: title.slice(0, 300),
    description: description.slice(0, 500),
    image,
    favicon,
    siteName,
  };

  cache.set(targetUrl, { data, expires: Date.now() + CACHE_TTL_MS });
  return data;
}

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/api/card', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(400).json({ error: 'Missing required "url" query parameter' });
  }
  try {
    const data = await fetchMetadata(targetUrl);
    res.json(data);
  } catch (err) {
    res.status(422).json({ error: err.message || 'Failed to generate link card' });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Link card service listening on http://localhost:${PORT}`);
});
