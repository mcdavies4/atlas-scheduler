const { supabase } = require('../utils/supabase');
const { sendBatch } = require('../utils/whatsapp');

// Runs on the 1st of every month at 9am WAT
// Sends each business account a summary of their previous month's searches

async function runMonthlyReports() {
  console.log('📊 Running monthly delivery reports...');

  const now       = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthName = lastMonth.toLocaleString('en-GB', { month: 'long', year: 'numeric' });

  try {
    // Get all business accounts
    const { data: businesses, error } = await supabase
      .from('business_accounts')
      .select('*');

    if (error || !businesses || businesses.length === 0) {
      console.log('No business accounts found.');
      return;
    }

    console.log(`Found ${businesses.length} business accounts.`);
    const messages = [];

    for (const biz of businesses) {
      // Get their search history for last month
      const { data: searches } = await supabase
        .from('search_history')
        .select('*')
        .eq('phone', biz.phone)
        .gte('created_at', lastMonth.toISOString())
        .lt('created_at', thisMonth.toISOString())
        .order('created_at', { ascending: false });

      if (!searches || searches.length === 0) continue;

      // Build stats
      const totalSearches  = searches.length;
      const uniqueRoutes   = new Set(searches.map(s => `${s.pickup}-${s.dropoff}`)).size;
      const topCompanyMap  = {};
      searches.forEach(s => {
        if (s.top_company) topCompanyMap[s.top_company] = (topCompanyMap[s.top_company] || 0) + 1;
      });
      const topCompany = Object.entries(topCompanyMap).sort((a, b) => b[1] - a[1])[0];
      const cities     = [...new Set(searches.map(s => s.city).filter(Boolean))];

      // Build report message
      let report = `📊 *Atlas Monthly Report — ${monthName}*\n\n`;
      report    += `Hi *${biz.business_name}*! Here's your delivery summary:\n\n`;
      report    += `🔍 *Searches made:* ${totalSearches}\n`;
      report    += `🗺️ *Unique routes:* ${uniqueRoutes}\n`;
      if (cities.length > 0) report += `📍 *Cities:* ${cities.join(', ')}\n`;
      if (topCompany) report += `🏆 *Most used:* ${topCompany[0]} (${topCompany[1]}x)\n`;
      report    += `\n`;

      // Recent routes
      if (searches.length > 0) {
        report += `*Recent routes:*\n`;
        searches.slice(0, 3).forEach(s => {
          report += `• ${s.pickup} → ${s.dropoff}\n`;
        });
        report += '\n';
      }

      report += `Type *hi* on Atlas to book your next delivery.\n`;
      report += `_Atlas · Nigeria Logistics Assistant_`;

      messages.push({ phone: biz.phone, text: report });
    }

    if (messages.length === 0) {
      console.log('No businesses had activity last month.');
      return;
    }

    console.log(`Sending reports to ${messages.length} businesses...`);
    const results = await sendBatch(messages, 1500);
    const sent    = results.filter(r => r.success).length;

    console.log(`✅ Monthly reports sent: ${sent}/${messages.length}`);

    // Notify admin
    if (process.env.ADMIN_PHONE) {
      await sendBatch([{
        phone: process.env.ADMIN_PHONE,
        text:  `📊 Atlas Monthly Reports: ${sent}/${messages.length} sent for ${monthName}.`,
      }]);
    }
  } catch (err) {
    console.error('Monthly report error:', err);
  }
}

module.exports = { runMonthlyReports };
