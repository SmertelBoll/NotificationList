# Запуск NotificationList

## 1. Atlas

Network Access → Add IP Address → `0.0.0.0/0`. У безкоштовного Render немає сталої адреси.

## 2. GitHub

Репозиторій має бути на GitHub: Render бере код звідти. `backend/.env` у git не потрапляє.

## 3. Ключі для сповіщень

Один раз, у теці `backend`:

    npx web-push generate-vapid-keys

Команда надрукує пару: Public Key і Private Key. Збережіть обидва. Приватний ключ іде лише в Render, не в git і не в Netlify.
Нова пара означає, що кожен браузер підпишеться заново (сам, коли сайт відкриють).

## 4. Render (сервер)

Новий сервер: New → Blueprint → вибрати репозиторій, Render прочитає `render.yaml` і спитає змінні.
Сервер уже є: відкрити його → Environment → додати змінні руками → Save, rebuild, and deploy.

| Змінна | Значення |
|---|---|
| `MONGODB_URI` | рядок підключення з `backend/.env` (з назвою бази `notificationlist` наприкінці) |
| `CORS_ORIGINS` | адреса сайту на Netlify, наприклад `https://my-site.netlify.app`; кілька через кому |
| `VAPID_PUBLIC_KEY` | Public Key з кроку 3 |
| `VAPID_PRIVATE_KEY` | Private Key з кроку 3 |
| `VAPID_SUBJECT` | необов'язково; без неї береться адреса сайту |
| `IPINFO_TOKEN` | необов'язково |

`JWT_ACCESS_SECRET` і `JWT_REFRESH_SECRET` Blueprint створює сам. На наявному сервері їх не міняйте, інакше всі вийдуть з акаунтів.

Перевірка: `https://<адреса сервера>/health` показує `{"ok":true}`.
Нагадування розсилає сервер, тому він не має засинати: `/health` треба відкривати кожні 10 хвилин (наприклад, UptimeRobot чи cron-job.org).
Після перерви до 6 годин сервер надішле пропущене, що ще не застаріло.

## 5. Netlify (сайт)

1. Add new project → Import an existing project → GitHub → вибрати репозиторій.
2. Налаштування збірки Netlify бере з `netlify.toml`: base `frontend`, команда `npx expo export -p web`, тека `dist`. Нічого не міняти.
3. Add environment variables → `EXPO_PUBLIC_API_URL` = адреса сервера на Render, наприклад `https://my-api.onrender.com` (без `/` і шляху наприкінці).
   Без неї збірка зупиниться з помилкою. Усе, що починається з `EXPO_PUBLIC_`, видно кожному: секретів туди не писати.
4. Deploy. Адресу сайту вписати в `CORS_ORIGINS` на Render (крок 4).

Далі сайт перезбирається сам після кожного push у `main`. Якщо змінилася `EXPO_PUBLIC_API_URL`: Deploys → Trigger deploy.

## 6. На телефоні й ноутбуці

- Android, Chrome: меню ⋮ → «Додати на головний екран» → «Установити».
- iPhone, Safari: «Поділитися» → «На початковий екран». Сповіщення на iPhone працюють лише так (iOS 16.4+), і лише так Safari не стирає дані сайту, який довго не відкривали.
- Ноутбук, Chrome або Edge: значок установлення в адресному рядку.
- Сповіщення вмикаються на кожному пристрої окремо: Профіль → Нагадування → «Сповіщення на цьому пристрої», потім «Надіслати тестове сповіщення».
- Перед тим як видалити Android-застосунок, відкрийте його з інтернетом і дочекайтеся внизу меню «Синхронізовано». Якщо лишити обидва, нагадування приходитимуть двічі.

## 7. APK (необов'язково)

Код Android-застосунку лишився, але для сайту це не потрібно. Адреса сервера для APK записана в `frontend/eas.json` (двічі).

У теці `frontend`.

Хмарна збірка:

    npx eas-cli@latest login
    npx eas-cli@latest init
    npx eas-cli@latest build -p android --profile preview

`init` допише `projectId` в `app.json`, це треба закомітити. Наприкінці буде посилання на APK.

Збірка на цьому комп'ютері (потрібні Android SDK, JDK 17, CMake 3.31+, довгі шляхи у Windows):

    npx eas-cli@latest credentials -p android    # credentials.json → Download
    npm run apk

Готовий файл: `frontend/NotificationList.apk`. Ключ підпису (`credentials.json`) не губити й не комітити: без нього оновлення не встане поверх старої версії.
