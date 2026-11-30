# Frontend

Aplikacja React 19 (Vite): warstwa dostępowa (Presentation Layer). Wyświetla listę zadań i umożliwia ich dodawanie, edycję i usuwanie z walidacją formularza.

- `src/DataList.jsx`: widok listy zadań i formularz
- `src/api.js`: komunikacja z backendem (REST)
- `src/config.js`: adres API z zmiennej `VITE_API_URL`

Uruchomienie: `cp .env.example .env.local`, ustaw `VITE_API_URL=http://localhost:3000/api`, `npm install`, `npm run dev` (port 5173). W chmurze aplikacja jest serwowana z S3 przez CloudFront. Szczegóły w głównym [README](../README.md#quick-start).
