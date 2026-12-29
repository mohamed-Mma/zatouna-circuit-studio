# دليل المطور

## المعمارية
```
app/
  engine/            ← لا React هنا أبدًا
    types.ts         نماذج البيانات (netlist, branch, node)
    linalg.ts        حل المصفوفات + كشف التفرد
    models.ts        registry نماذج المكونات (العنصر الكهربائي + الحدود)
    netlist.ts       الأسلاك → نقاط، الجزر، الأرضي
    dc.ts            MNA + التيارات + القدرة + المقاومة المكافئة
    transient.ts     خطوات زمنية (backward Euler)
    signals.ts       موجات وPWM وقياس تردد
    pins.ts          قدرات الأطراف + قواعد التوافق
    debug.ts         الأخطاء والخطورة والاقتراحات
    instruments.ts   أجهزة القياس
    codegen.ts       مولد الكود
    arduinoRuntime.ts مقابس/محلل/مفسّر للأردوينو
    boardBridge.ts   ربط الكود بالمحرك
    learn.ts         كورسات واختبارات وشهادات
    challenges2.ts   تحديات وتقييم
    gamification.ts  XP وأوسمة وسلاسل
    reports.ts       تقارير وتصدير
    zip.ts           ZIP بدون مكتبات
    pwa.ts           مساعدات PWA
  page.tsx           اللوحة
  components/
    panels/          DiagPanel (الفاحص/الأجهزة)، LearnPanel (التعلّم/التحديات)، TimeLab، ProgressPanel، CalcPanel، PcbPanel ...
    features/        ArduinoIDE، Room، View3D، ImageImport، CustomParts
    ui/              Graphics، Icons، Pwa (الأوفلاين)
  data/              catalog، templates، challenges
  hooks/             useProject (الحفظ والتراجع)
tests/engine/        اختبارات المحرك
```

## إضافة مكوّن جديد
1. ضيف النوع في `ComponentKind` و`COMPONENT_CATALOG` في `app/data/catalog.ts` (الأطراف بإحداثياتها).
2. ضيف نموذجه في `app/engine/models.ts` (عناصر كهربائية + `vMax`/`iMax`/`pMax`).
3. ضيف قدرات أطرافه في `app/engine/pins.ts` لو محتاج قواعد خاصة.
4. ضيف رسمة في `app/components/ui/Graphics.tsx` (أو سيبها تستخدم الشكل العام).
5. اكتب اختبار في `tests/engine/`.

## إضافة أداة أو تقرير
أضف دالة نقية في `app/engine/` واختبارها، وبعدين اربطها في الـ UI.

## قواعد
- المحرك نقي: مدخلات → مخرجات، بدون `window` أو React.
- كل حاجة بتتجرّب بـ vitest.
- الموقع ثابت: ممنوع أي API route أو سيرفر.

## الأوامر
```bash
npm run dev
npm test
npm run build
npm run verify
npm run lint
```
