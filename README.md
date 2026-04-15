# Atlas Scheduler ⏰
**Background job service for Atlas Agent — monthly reports and broadcast notifications**

Runs as a separate Railway service alongside the main Atlas Agent bot.

---

## What it does

### Monthly Delivery Reports
Every 1st of the month at 9am WAT, sends each registered business account a WhatsApp summary of their previous month:
- Total searches made
- Unique routes
- Cities covered  
- Most used courier company
- Recent routes

### WhatsApp Broadcast — New Companies
Every day at 10am WAT, checks for newly approved company suggestions and broadcasts to users in that city who've previously searched there.

Can also be triggered manually via the admin API.

---

## Setup

### 1. Install
```bash
npm install
cp .env.example .env
```

### 2. Supabase
Run `supabase/scheduler_tables.sql` in your Supabase SQL editor (same project as atlas-agent).

### 3. Fill .env
```
SUPABASE_URL=same as atlas-agent
SUPABASE_SERVICE_ROLE_KEY=same as atlas-agent
WHATSAPP_PHONE_NUMBER_ID=same as atlas-agent
WHATSAPP_ACCESS_TOKEN=same as atlas-agent
ADMIN_PHONE=your_whatsapp_number
ADMIN_API_KEY=choose_a_secret_key
PORT=3001
```

### 4. Deploy to Railway
Create a NEW Railway service (separate from atlas-agent). Same GitHub repo or a new one.

---

## Admin API

All endpoints require `x-admin-key` header matching `ADMIN_API_KEY`.

### Trigger monthly reports manually
```
POST /trigger/monthly-reports
Headers: x-admin-key: your_key
```

### Broadcast a new company
```
POST /broadcast/company
Headers: x-admin-key: your_key
Body: {
  "name": "Swift Couriers",
  "phone": "08012345678",
  "city": "Lagos",
  "description": "Fast same-day delivery across Lagos"
}
```

### Trigger broadcast check manually
```
POST /trigger/broadcast-check
Headers: x-admin-key: your_key
```

---

## Cron Schedule
| Job | Schedule | Timezone |
|-----|----------|----------|
| Monthly reports | 1st of month, 9am | Africa/Lagos (WAT) |
| Broadcast check | Daily, 10am | Africa/Lagos (WAT) |
