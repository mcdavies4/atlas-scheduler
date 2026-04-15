const { supabase } = require('../utils/supabase');
const { sendBatch, sendWhatsApp } = require('../utils/whatsapp');

// Broadcast a new company listing to relevant users
// Called manually via the admin API endpoint or when a suggestion is approved

async function broadcastNewCompany(company) {
  console.log(`📢 Broadcasting new company: ${company.name} in ${company.city}`);

  try {
    const city = company.city?.toLowerCase();
    if (!city) {
      console.log('No city provided — skipping broadcast.');
      return;
    }

    // Find users who have searched in this city
    const { data: searches } = await supabase
      .from('search_history')
      .select('phone, city, pickup, dropoff')
      .ilike('city', `%${city}%`)
      .order('created_at', { ascending: false });

    if (!searches || searches.length === 0) {
      console.log(`No users found who searched in ${city}.`);
      return;
    }

    // Deduplicate by phone — one message per user
    const uniquePhones = [...new Set(searches.map(s => s.phone))];
    console.log(`Found ${uniquePhones.length} unique users in ${city}.`);

    const messages = uniquePhones.map(phone => ({
      phone,
      text: buildBroadcastMessage(company, city),
    }));

    // Send with 2 second delay between messages
    const results = await sendBatch(messages, 2000);
    const sent    = results.filter(r => r.success).length;

    console.log(`✅ Broadcast sent: ${sent}/${messages.length}`);

    // Log the broadcast
    await supabase.from('broadcasts').insert({
      company_name: company.name,
      city:         company.city,
      recipients:   sent,
      sent_at:      new Date().toISOString(),
    });

    return { sent, total: messages.length };
  } catch (err) {
    console.error('Broadcast error:', err);
    return { sent: 0, total: 0 };
  }
}

function buildBroadcastMessage(company, city) {
  let msg = `📢 *New courier on Atlas!*\n\n`;
  msg    += `We've just added *${company.name}* to Atlas for deliveries in *${company.city || city}*.\n\n`;

  if (company.phone)       msg += `📞 ${company.phone}\n`;
  if (company.description) msg += `${company.description}\n`;
  if (company.website)     msg += `🌐 ${company.website}\n`;

  msg += `\nThey'll now appear in your Atlas searches automatically.\n\n`;
  msg += `Type *hi* to find couriers for your next delivery 🚀\n`;
  msg += `_Atlas · Nigeria Logistics Assistant_`;

  return msg;
}

// Daily check — broadcast any newly approved company suggestions
async function broadcastApprovedSuggestions() {
  console.log('🔍 Checking for newly approved suggestions...');

  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const { data: approved } = await supabase
      .from('company_suggestions')
      .select('*')
      .eq('status', 'approved')
      .gte('updated_at', yesterday.toISOString());

    if (!approved || approved.length === 0) {
      console.log('No newly approved suggestions.');
      return;
    }

    console.log(`Found ${approved.length} approved suggestions to broadcast.`);

    for (const suggestion of approved) {
      await broadcastNewCompany({
        name:        suggestion.company_name,
        phone:       suggestion.phone,
        city:        suggestion.city,
        description: suggestion.description,
      });

      // Mark as broadcasted
      await supabase.from('company_suggestions')
        .update({ status: 'broadcasted' })
        .eq('id', suggestion.id);
    }
  } catch (err) {
    console.error('Broadcast check error:', err);
  }
}

module.exports = { broadcastNewCompany, broadcastApprovedSuggestions };
