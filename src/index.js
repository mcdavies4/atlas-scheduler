require('dotenv').config();
const cron    = require('node-cron');
const express = require('express');
const { runMonthlyReports }              = require('./jobs/monthly-report');
const { broadcastApprovedSuggestions, broadcastNewCompany } = require('./jobs/broadcast');

const app = express();
app.use(express.json());

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    status:  'ok',
    service: 'Atlas Scheduler',
    version: '1.0.0',
    jobs: [
      'Monthly reports — 1st of month at 9am WAT',
      'Broadcast check — daily at 10am WAT',
    ],
  });
});

// ─── Admin API endpoints ──────────────────────────────────────────────────────

// Manually trigger monthly reports (for testing)
app.post('/trigger/monthly-reports', async (req, res) => {
  const key = req.headers['x-admin-key'];
  if (key !== process.env.ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  console.log('Manual trigger: monthly reports');
  runMonthlyReports().catch(console.error);
  res.json({ status: 'triggered' });
});

// Manually broadcast a new company
app.post('/broadcast/company', async (req, res) => {
  const key = req.headers['x-admin-key'];
  if (key !== process.env.ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });

  const { name, phone, city, description, website } = req.body;
  if (!name || !city) return res.status(400).json({ error: 'name and city required' });

  console.log(`Manual broadcast: ${name} in ${city}`);
  const result = await broadcastNewCompany({ name, phone, city, description, website });
  res.json({ status: 'sent', ...result });
});

// Trigger broadcast check manually
app.post('/trigger/broadcast-check', async (req, res) => {
  const key = req.headers['x-admin-key'];
  if (key !== process.env.ADMIN_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  broadcastApprovedSuggestions().catch(console.error);
  res.json({ status: 'triggered' });
});

// ─── Cron schedules ───────────────────────────────────────────────────────────

// Monthly reports — 1st of every month at 9am WAT (UTC+1 = 8am UTC)
cron.schedule('0 8 1 * *', () => {
  console.log('⏰ Cron: Monthly reports');
  runMonthlyReports().catch(console.error);
}, { timezone: 'Africa/Lagos' });

// Daily broadcast check — 10am WAT
cron.schedule('0 10 * * *', () => {
  console.log('⏰ Cron: Broadcast check');
  broadcastApprovedSuggestions().catch(console.error);
}, { timezone: 'Africa/Lagos' });

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`⏰ Atlas Scheduler running on port ${PORT}`);
  console.log('Cron jobs active:');
  console.log('  • Monthly reports: 1st of month at 9am WAT');
  console.log('  • Broadcast check: daily at 10am WAT');
});
