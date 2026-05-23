# Tracks — платформа учебных треков

Веб-приложение с коллаборативными конспектами (CRDT), модерацией Q&A и навигацией по графу тем и предусловий (DAG).

## Стек

- Next.js 14 App Router, TypeScript, Tailwind CSS
- Yjs + y-websocket + tiptap — совместное редактирование в реальном времени
- React Flow — визуализация графа тем
- Zustand + TanStack Query — управление состоянием и данными
- JSON-хранилище + REST API через Next.js Route Handlers
- bcryptjs + jsonwebtoken — аутентификация по куке
- Inter — шрифт интерфейса

## Запуск

```bash
npm install
npm run seed      # разовая инициализация демо-данных
npm run dev
```

- Веб-интерфейс: http://localhost:3000
- Сервер совместного редактирования (y-websocket): ws://localhost:1234

## Демо-доступы

| Роль       | Email             | Пароль |
| ---------- | ----------------- | ------ |
| Студент    | student@demo.test | 123456 |
| Эксперт    | expert@demo.test  | 123456 |
| Модератор  | mod@demo.test     | 123456 |

## Структура

```
src/app          Next.js App Router: страницы и API-маршруты
src/components   UI-компоненты (AppLayout, Modal, NoteEditor, TopicGraph)
src/lib          Доменная логика: db, auth, graph, search, ids
src/store        Клиентское состояние (zustand)
src/types        Общие типы
server/yws.mjs   Y-websocket сервер для совместного редактирования
scripts/seed.ts  Сидинг демо-данных
data/db.json     Файл-хранилище (создаётся автоматически)
```

## Скрипты

- `npm run dev` — Next.js + y-websocket
- `npm run build` / `npm run start` — продакшн-сборка
- `npm run seed` — загрузка пилотного датасета (2 трека, темы, Q&A)
- `npm run type-check` — строгая проверка типов

## Переменные окружения (опционально)

```
AUTH_SECRET=change-me-in-prod
NEXT_PUBLIC_YWS_URL=ws://localhost:1234
YWS_PORT=1234
```
