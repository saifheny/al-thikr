# أنا مؤمن — Cloudflare Worker للإشعارات الخلفية (Web Push)

خادم خفيف على Cloudflare Workers يرسل إشعارات مواقيت الصلاة للمستخدمين **حتى عند إغلاق التطبيق أو المتصفح بالكامل**:
- إشعار قبل كل صلاة مفروضة (الفجر، الظهر، العصر، المغرب، العشاء) بـ **15 دقيقة**.
- إشعار **عند موعد الصلاة بالضبط**.
- يعمل عبر Cron Trigger كل دقيقة (`* * * * *`) مع تخزين الاشتراكات وكاش المواقيت في KV (`PRAYER_SUBS`).

## نقاط النهاية (Endpoints)
- `GET /health` — التحقق من عمل الخادم.
- `GET /vapid-public-key` — إرجاع المفتاح العام لـ VAPID.
- `POST /subscribe` — حفظ أو تحديث اشتراك Web Push والموقع والمواقيت.
- `POST /unsubscribe` — إلغاء الاشتراك.
- `POST /test-push` — إرسال إشعار تجريبي فوري لاشتراك معين.

## أوامر الصيانة
```bash
# تحديث النشر بعد أي تعديل
npx wrangler deploy --cwd cloudflare-worker

# متابعة السجلات الحية
npx wrangler tail --cwd cloudflare-worker

# تدوير مفاتيح VAPID (اختياري)
node cloudflare-worker/scripts/generate-vapid.mjs
npx wrangler secret put VAPID_PUBLIC_KEY --cwd cloudflare-worker
npx wrangler secret put VAPID_PRIVATE_KEY --cwd cloudflare-worker
```

> لا تقم برفع `VAPID_PRIVATE_KEY` إلى المستودع؛ يُحفظ فقط كـ Secret داخل Cloudflare.
