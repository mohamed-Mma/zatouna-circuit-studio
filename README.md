<div align="center">

<img src="public/icon.svg" width="88" alt="شعار زتونة" />

# Zatouna Circuit Studio — زتونة

**مختبر دوائر إلكترونية في المتصفح: وصّل، شغّل، قيس، واتعلّم.**

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/tests-287_passing-2ea44f)

</div>

![واجهة زتونة: دائرة بطارية ومفتاح ومقاومة وليد](docs/images/screenshot.png)

زتونة محاكي دوائر تعليمي بواجهة عربية. بيشتغل كله في المتصفح كموقع ثابت من غير سيرفر خاص بيه، وتقدر تثبّته كتطبيق. فيه شاشة ترحيب وأصوات خفيفة تقدر تكتمها من الشريط العلوي.

## المميزات

| | |
|---|---|
| <img src="docs/images/icons/bolt.svg" width="18" alt=""> **محاكاة كهربائية** | Modified Nodal Analysis (قوانين كيرشوف): جهد وتيار وقدرة ومقاومة مكافئة |
| <img src="docs/images/icons/clock.svg" width="18" alt=""> **محاكاة زمنية** | دوائر RC / RL / RLC ونبضات PWM مع رسم بياني |
| <img src="docs/images/icons/warning.svg" width="18" alt=""> **فاحص الدوائر** | قصر، قطبية معكوسة، تيار زايد، أرضي ناقص، وغيرها مع اقتراح الحل |
| <img src="docs/images/icons/device.svg" width="18" alt=""> **أجهزة قياس** | ملتيميتر، أوسيلوسكوب، محلل منطقي، عداد تردد |
| <img src="docs/images/icons/plug.svg" width="18" alt=""> **59 قطعة** | أردوينو، ESP32، حساسات، محركات، شاشات، وقطع مخصصة من عندك |
| <img src="docs/images/icons/file.svg" width="18" alt=""> **Arduino IDE** | محرر Monaco، توليد كود من التوصيلات، ومحاكاة للسكتش |
| <img src="docs/images/icons/cap.svg" width="18" alt=""> **تعلّم وتحديات** | 7 كورسات، 17 درس، 12 تحدي بتقييم تلقائي، XP وأوسمة |
| <img src="docs/images/icons/wrench.svg" width="18" alt=""> **تصميم** | لوحة تجارب، عرض 3D، تصميم PCB وتصدير ملفات التصنيع |
| <img src="docs/images/icons/phone.svg" width="18" alt=""> **تعاون** | غرف مشتركة (WebRTC) فيها شات ومكالمات، ومشاركة بلينك أو QR |
| <img src="docs/images/icons/download.svg" width="18" alt=""> **تصدير** | JSON، SVG، BOM، تقارير، وZIP |

## التشغيل

محتاج **Node.js 22**.

```bash
npm install
npm run dev      # http://localhost:3000
```

| الأمر | بيعمل إيه |
|---|---|
| `npm test` | اختبارات المحرك (vitest) |
| `npm run lint` | فحص الكود |
| `npm run build` | بناء الموقع الثابت في `out/` |
| `npm run verify` | يتأكد إن الـ export كامل |
| `npm run check` | الاختبارات والبناء والتحقق مرة واحدة |

## ترتيب المشروع

```text
app/
├── page.tsx, layout.tsx      # الصفحة الرئيسية والهيكل
├── engine/                   # المحرك (TypeScript من غير React)
├── components/
│   ├── panels/               # النوافذ واللوحات الجانبية
│   ├── features/             # IDE، التعلّم، الغرف، 3D، استيراد الصور
│   └── ui/                   # رسومات القطع، الأيقونات، PWA
├── data/                     # القطع والقوالب والتحديات
└── hooks/                    # حفظ المشروع والتراجع والأصوات
tests/engine/                 # اختبارات المحرك
scripts/                      # فحوصات الجودة
docs/                         # الأدلة والتقارير
public/                       # الأيقونة والـ manifest والـ service worker
```

## التوثيق

- [دليل المستخدم](docs/USER_GUIDE.md)
- [دليل المطور](docs/DEVELOPER.md)
- [دليل القطع](docs/COMPONENTS.md)
- [دليل المحاكاة](docs/SIMULATION.md)
- [خطة التطوير](docs/project/ROADMAP.md) و[سجل التغييرات](CHANGELOG.md)

## النشر

أي push على `main` بينشر على GitHub Pages عن طريق `.github/workflows/deploy.yml`.
الـ `basePath` مضبوط على اسم الريبو `zatouna-circuit-studio`، ولو غيّرت الاسم عدّله في `next.config.ts`.

## حدود معروفة

- المحاكاة **تعليمية**. راجع الداتاشيت قبل ما توصّل قطع حقيقية.
- صلاحيات الغرف وكلمة السر مش حماية حقيقية، فمتشاركش كود الروم غير مع ناس تعرفهم.
- لينك الـ QR مش بيفتح المشروع المشترك لو الزائر عنده مشروع محفوظ قبل كده.
- محاكي الكود بيدعم جزء من C++ الخاصة بأردوينو، ومن غير interrupts.

## المساهمة

اقرا [CONTRIBUTING.md](CONTRIBUTING.md) الأول.

## الترخيص

**GNU AGPL v3 أو أي إصدار أحدث** — النص الكامل في [LICENSE](LICENSE).

تقدر تستخدم الكود وتعدّله وتوزّعه، بشرط إن النسخ المعدّلة تفضل بنفس الرخصة ومعاها السورس، حتى لو بتقدّمها كموقع بس.

Copyright © 2026 Mohamed Mahmoud
