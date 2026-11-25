# Promo Banner Builder

Интерактивный прототип Coral Club для работы с промобаннерами в Content Manager и Design Lab. Кампании и загруженные пользователем изображения сохраняются в IndexedDB конкретного браузера.

## Локальный запуск

В PowerShell из корня репозитория:

```powershell
$env:PROMO_FONT_DIR = (Resolve-Path './builder/fonts').Path
node builder/serve.cjs
```

Откройте http://127.0.0.1:4173/.

## GitHub Pages

Исходники приложения находятся в `builder/`. Команда `bash scripts/build-pages.sh` собирает статический сайт в `dist/` и проверяет синтаксис JavaScript. Пути к шрифтам, изображениям и скриптам относительные.

В настройках репозитория выберите **Settings → Pages → Source → GitHub Actions**. После каждого push в `main` workflow собирает артефакт и публикует его в окружении `github-pages`. URL опубликованной версии отображается в результате задания Deploy.

Права на шрифты, фирменные элементы и изображения определяются лицензиями соответствующих правообладателей.
