# دليل المكونات

كل مكوّن له:
- **أطراف** في `app/data/catalog.ts` (id، label، وصف، إحداثيات، نوع).
- **نموذج كهربائي** في `app/engine/models.ts`: عناصر (مقاومة/مصدر/دايود/مكثف/ملف) + حدود تشغيل.
- **قدرات أطراف** في `app/engine/pins.ts`: النطاق الكهربائي، اتجاه الإشارة، حد التيار.

## أمثلة من الأنواع المدعومة (الإجمالي 59)
مصادر: `battery_9v`, `battery_18650`, `battery_pack_blue`.
متحكمات: `arduino_uno`, `arduino_mega`, `esp32`, `esp32_cam`.
إلكترونيات: `resistor_220`, `resistor_1k`, `resistor_10k`, `potentiometer`, `ldr`, `capacitor`, `inductor`, `diode`, `zener_diode`, `transistor_npn`, `opamp`, `voltage_regulator`.
مخارج: `led_red`, `led_green`, `led_blue`, `rgb_led`, `neopixel`, `buzzer`, `relay_5v`, `dc_motor`, `servo_motor`, `fan`, `lcd_i2c`, `lcd_16x2`, `oled_096`, `seven_segment`, `tft_face`.
حساسات: `dht11`, `ultrasonic`, `pir`, `mpu6050`.
تحكم: `l298n`, `switch_spdt`, `push_button`.
أخرى: `breadboard`, `hc05`.

## نموذج مكوّن (مثال)
```ts
resistor_1k: { elements: () => resistor(1000, "1kΩ"), pMax: 0.25, iMax: 0.5 }
led_red:     { elements: () => [{ kind: "diode", a: "anode", b: "cathode", vf: 2.0, rs: 12 }], iMax: 0.035 }
lcd_16x2:    { elements: () => [load("vcc","gnd",5,0.025,"LCD")], supply: { vcc:"vcc", gnd:"gnd" }, vMin:4.5, vMax:5.5 }
```

## ملاحظات
- مكونات المتحكم بتدي كل طرف GPIO مقاومة سحب 1MΩ للأرضي، عشان المسار المعلق ما يعملش مصفوفة مفردة.
- الدايود بيستخدم نموذج هبوط جهد ثابت + مقاومة ديناميكية.
- الموديولات (شاشات/حساسات) بتتمثل كحمل بمقاومة = Vnom / Inom.
