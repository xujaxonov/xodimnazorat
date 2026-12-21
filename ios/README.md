# Montajchi — iPhone ilovasi

SwiftUI, tashqi kutubxonasiz. Android ilovasi bilan bir xil server API (`/app/api/login`, `/state`, `/consent`, `/sync`, `/logout`).
Mac kerak emas: GitHub Actions'ning macOS kompyuterida yig'iladi (`.github/workflows/ios.yml`) va TestFlight'ga yuklanadi.

## Qanday ishlaydi
- Ish vaqtida: aniq kuzatuv (`startUpdatingLocation`, fonda), har daqiqada tirik signal, 20 m / 2 daqiqada nuqta, oflayn navbat.
- Doim: «sezilarli o'zgarish» kuzatuvi — iOS ilovani yopiq bo'lsa ham uyg'otishi mumkin.
- Ish boshida ilova uyg'onmasa: 15 daqiqadan keyin «ilovani oching» bildirishnomasi.
- Ilova qo'lda yopilsa: serverga `app_closed` hodisasi (iOS bersa) va panelda «Signal yo'q».
- GPS / joylashuv ruxsati o'chirilsa: `gps_off` hodisasi va bildirishnoma.

## Bir martalik sozlash
1. **Apple Developer Program** ($99/yil): developer.apple.com/programs.
2. **Bundle ID**: developer.apple.com → Certificates, Identifiers & Profiles → Identifiers → «+» → App IDs → App →
   Bundle ID (Explicit): `uz.camerasamarkand.montajchi`, nomi: Montajchi.
3. **App Store Connect**: appstoreconnect.apple.com → Apps → «+» → New App → iOS, nomi «Montajchi nazorat»
   (band bo'lsa boshqasi), til: Uzbek/Russian, Bundle ID: yuqoridagi, SKU: montajchi.
4. **API kalit**: App Store Connect → Users and Access → Integrations → App Store Connect API → «+»,
   nomi «github», ruxsat **Admin**. `.p8` faylni yuklab oling (faqat bir marta beriladi), **Key ID** va **Issuer ID** ni yozib oling.
5. **Team ID**: developer.apple.com → Account → Membership details.
6. **GitHub**: shaxsiy (private) repo, bu papkani yuklang. Settings → Secrets and variables → Actions → New repository secret:
   `TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (.p8 faylning butun matni).
7. Actions → iOS → Run workflow. 15–20 daqiqada TestFlight'da paydo bo'ladi.

## TestFlight sinovchilar
- **Ichki** (tekshiruvsiz, darhol): App Store Connect foydalanuvchilari (Users and Access ga qo'shilgan Apple ID lar).
- **Tashqi** (ustalar uchun qulay): TestFlight → External Testing → guruh → «Public link». Birinchi versiya Apple'ning
  qisqa beta tekshiruvidan o'tadi (odatda 1 kun). Tekshiruvchi uchun namuna login: panelda alohida «apple-review» ustasi oching.
- Har bir build 90 kun amal qiladi — muddat tugashidan oldin yangi build yuklang (Run workflow).
