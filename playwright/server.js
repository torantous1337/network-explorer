const express = require('express');
const { chromium } = require('playwright');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;

let browser;

async function getBrowser() {
  if (!browser || !browser.isConnected()) {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-zygote',
      ],
    });
  }
  return browser;
}

app.post('/screenshot', async (req, res) => {
  const { url, width = 1280, height = 720 } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'url is required' });
  }

  let page;
  try {
    const br = await getBrowser();
    const context = await br.newContext({
      viewport: { width, height },
      ignoreHTTPSErrors: true,
      userAgent: 'Mozilla/5.0 (NetworkExplorer/1.0)',
    });

    page = await context.newPage();

    await page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 20000,
    });

    const screenshotBuffer = await page.screenshot({
      type: 'png',
      fullPage: false,
    });

    const base64 = screenshotBuffer.toString('base64');

    await context.close();

    return res.json({ screenshot: base64, url });
  } catch (err) {
    console.error(`Screenshot failed for ${url}:`, err.message);
    if (page) {
      try { await page.context().close(); } catch (_) {}
    }
    return res.status(500).json({ error: err.message });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`Playwright screenshot service running on port ${PORT}`);
  // Pre-warm browser
  try {
    await getBrowser();
    console.log('Browser pre-warmed successfully');
  } catch (err) {
    console.error('Browser pre-warm failed:', err.message);
  }
});

process.on('SIGTERM', async () => {
  if (browser) await browser.close();
  process.exit(0);
});
