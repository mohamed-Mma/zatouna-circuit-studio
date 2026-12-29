# Contributing

## المتطلبات
- Node.js 22
- npm

## الخطوات
1. `npm install`
2. `npm run dev`
3. عدّل الكود
4. `npm test` و `npm run build` لازم يعدّوا
5. اعمل commit برسالة واضحة

## قواعد الكود
- المحرك في `app/engine/` ممنوع يستورد React.
- أي ميزة جديدة في المحرك لازم يكون معاها اختبار في `tests/engine/`.
- أي بند في `CHECKLIST.md` ما يتعلّمش `[x]` غير لو اشتغل واتجرّب.
- لا تضيف سيرفر أو خدمة خارجية: المشروع بيتنشر كموقع ثابت.

## الاختبارات
```bash
npm test            # vitest run
npm run test:watch  # vitest
```

## الترخيص
أي مساهمة بتتنشر تحت AGPL-3.0-or-later، نفس رخصة المشروع.
