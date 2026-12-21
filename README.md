# Montajchi nazorat

Dalada ishlaydigan montajchilar ish vaqtida **qayerda bo'lgani, qancha turgani va qayerga borganini** ko'rsatadi. Montajchi ilovani bir marta o'rnatib kiradi — keyin hech narsa bosmaydi.

| Qism | Nima qiladi |
|---|---|
| **Android ilova «Montajchi»** (`android/`) | Faqat ish vaqtida fonda joylashuvni yuboradi, har daqiqada «tirik signal». GPS o'chirilsa ovozli ogohlantirish. Ekranda faqat «Kuzatuv yoqilgan». |
| **Server va rahbar paneli** (`src/`, `public/`) | Node 24, tashqi kutubxonasiz. **Bugun**: har montajchining vaqt chizig'i, xaritadagi yo'li va «Kun tartibi» (09:05–10:40 Turdi: Registon ko'chasi 14 — 1 soat 35 daq; Yo'lda 6,4 km …). **Hozir**: kim qayerda. **Joylar**: ofis, ombor, doimiy mijozlarga nom berish. Hisobot (CSV), sozlamalar. |
| **Telegram bot** (faqat rahbar uchun) | 1 soatdan uzoq bir joyda turish (manzili bilan), GPS o'chirildi, signal uzildi, signal kelmadi — darhol. 18:30 da kunlik xulosa. `/holat`. |

## Qanday ishlaydi

- Kuzatuv faqat ish kunlari, ish vaqtida (standart Du–Sha 09:00–18:00). Undan tashqari ma'lumot yig'ilmaydi va server qabul qilmaydi.
- 100 m doira ichida 5+ daqiqa turish = «to'xtash». 15+ daq sariq, 60+ daq qizil. «Tinch joy» (ofis, ombor) da uzoq turish belgilanmaydi.
- To'xtash manzili OpenStreetMap (Nominatim) orqali avtomatik aniqlanadi va bazada keshlanadi. Faqat koordinata yuboriladi. O'chirish: `.env` da `GEOCODE=0`.
- Bino ichida GPS sakrashi to'xtashni bo'lib tashlamaydi; ilova tirik signal yuborib tursa, signal yo'qolishi «uzilish» hisoblanmaydi.
- Bitta login = bitta telefon. Yangi telefon faqat panelda tasdiqlangach ishlaydi.

## Ishga tushirish

```
npm run demo     # namuna ma'lumotlar bilan: http://localhost:8080, parol: demo; ilova: akmal / 111111
npm start        # haqiqiy ish (.env sozlang)
npm test
```

`.env` (namuna `.env.example`): `ADMIN_PASSWORD`, `BOT_TOKEN` (ixtiyoriy), `PORT`, `TZ_OFFSET_MIN=300`, `GEOCODE` (0 = manzil aniqlanmaydi).

## Android ilovani yig'ish

```
cd android
set JAVA_HOME=%USERPROFILE%\dev\jdk-21
gradlew.bat assembleRelease --offline
copy app\build\outputs\apk\release\app-release.apk ..\public\montajchi.apk
```

Imzolash kaliti `android/keystore/` da (gitga kirmaydi). **Uni yo'qotmang**: boshqa kalit bilan imzolangan yangi versiya eski ilova ustidan o'rnatilmaydi.

Ilova birinchi ochilganda server manzili so'raladi (masalan `https://nazorat.example.uz`). Panel «Montajchilar» bo'limida APK yuklab olish havolasi bor.

## O'rnatish tartibi (har bir montajchi, 5 daqiqa)

1. Panelda montajchi qo'shing — login va parol chiqadi.
2. APK'ni telefonga o'rnating, kiring, rozilik matnini birga o'qing (O'RQ-547), qog'ozda ham imzolating.
3. «Telefon tayyormi?» — hamma qator yashil: GPS, «Har doim ruxsat berish», batareya tejash o'chiq, bildirishnomalar, avtozapusk (Xiaomi/Tecno/Infinix/Honor uchun ko'rsatma ilovada).
4. Panelda telefon holati «Tayyor» ekanini tekshiring. Tamom.
5. «Joylar» bo'limida ofisni qo'shing va «Tinch joy» belgilang.

## Hamkorlar uchun: tez boshlash

Kerak: Node.js 24+. Tashqi kutubxonalar yo'q (`npm install` shart emas).

```
git clone https://github.com/xujaxonov/xodimnazorat
cd xodimnazorat
npm run demo        # http://localhost:8080, parol: demo — 6 ta namuna usta, 14 kunlik GPS izlari
npm test            # 16 ta test
```

| Papka | Nima |
|---|---|
| `src/` | Server: API, kunni tahlil qilish (`analysis.js`), manzil aniqlash (`geocode.js`), Telegram bot, monitor |
| `public/` | Rahbar paneli (oddiy HTML/CSS/JS + Leaflet). Dizayn qoidalari: `DESIGN.md` |
| `android/` | Android ilova (Java, WebView UI: `app/src/main/assets/index.html`) |
| `ios/` | iPhone ilova (SwiftUI). Yig'ish va TestFlight: `ios/README.md` |
| `test/` | `node --test` testlari |

Maxfiy narsalar repoda yo'q: server `.env` (panel paroli, `BOT_TOKEN`), baza (`data/`), Android imzo kaliti (`android/keystore/`).
O'z kompyuteringizda `.env.example` dan `.env` nusxa olib, o'z qiymatlaringizni yozing.
Android release APK ni rasmiy kalitsiz yig'sangiz, u o'rnatilgan rasmiy ilova ustidan yangilanmaydi — sinash uchun `assembleDebug` ishlating.
