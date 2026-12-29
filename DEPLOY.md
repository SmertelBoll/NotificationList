# Запуск NotificationList

## 1. Atlas

Network Access → Add IP Address → `0.0.0.0/0`. У безкоштовного Render немає сталої адреси.

## 2. GitHub

Репозиторій має бути на GitHub: Render бере код звідти. `backend/.env` у git не потрапляє.

## 3. Render

1. New → Blueprint → вибрати репозиторій. Render прочитає `render.yaml`.
2. `MONGODB_URI`: рядок підключення з `backend/.env` (з назвою бази `notificationlist` наприкінці).
3. `IPINFO_TOKEN` можна лишити порожнім. JWT-секрети Render створить сам.
4. Після деплою відкрити `https://notificationlist-api.onrender.com/health`, має бути `{"ok":true}`.

Якщо Render дав іншу адресу, впишіть її в `frontend/eas.json` (двічі) ще до збірки APK.
Безкоштовний сервер засинає, перший запит після паузи може тривати до хвилини. Застосунок тим часом працює з локальними даними.

## 4. APK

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
