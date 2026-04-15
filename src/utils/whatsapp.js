const axios = require('axios');

const WA_URL = `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

async function sendWhatsApp(to, text) {
  try {
    await axios.post(
      WA_URL,
      {
        messaging_product: 'whatsapp',
        recipient_type:    'individual',
        to,
        type: 'text',
        text: { body: text, preview_url: false },
      },
      {
        headers: {
          Authorization:  `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    );
    console.log(`✅ Sent to ${to}`);
    return true;
  } catch (err) {
    console.error(`❌ Failed to send to ${to}:`, err?.response?.data || err.message);
    return false;
  }
}

// Rate-limited batch send — WhatsApp has message rate limits
async function sendBatch(messages, delayMs = 1000) {
  const results = [];
  for (const msg of messages) {
    const result = await sendWhatsApp(msg.phone, msg.text);
    results.push({ phone: msg.phone, success: result });
    // Wait between messages to respect rate limits
    await new Promise(r => setTimeout(r, delayMs));
  }
  return results;
}

module.exports = { sendWhatsApp, sendBatch };
