# Backend

API REST w Node.js 24 + Express 5: warstwa logiki (Application Layer). Lokalnie działa jako zwykły serwer HTTP, a w chmurze jako funkcja AWS Lambda (`src/lambda.js`, `serverless-http`).

```text
backend/
├── src/
│   ├── app.js            # konfiguracja Express: logowanie żądań, CORS, trasy, obsługa błędów
│   ├── index.js          # start lokalnego serwera
│   ├── lambda.js         # handler AWS Lambda
│   ├── config.js         # konfiguracja ze zmiennych środowiskowych
│   ├── routes/           # kontrolery (trasy /api/tasks)
│   ├── repositories/     # Repository: dostęp do danych (obecnie w pamięci)
│   └── validation/       # walidacja i DTO zadania
└── tests/                # testy API (node:test)
```

Uruchomienie: `cp .env.example .env`, `npm install`, `npm start` (API na porcie 3000), testy: `npm test`. Opis endpointów jest w głównym [README](../README.md#api-endpoints).
