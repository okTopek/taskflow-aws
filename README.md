# taskflow-aws

> System webowy do zarządzania zadaniami, wdrożony w chmurze publicznej **AWS** (CloudFront + S3, AWS Lambda, baza PostgreSQL w RDS).

[![CI & Security Scan](https://github.com/okTopek/taskflow-aws/actions/workflows/ci.yml/badge.svg)](https://github.com/okTopek/taskflow-aws/actions/workflows/ci.yml)
[![CD Deploy](https://github.com/okTopek/taskflow-aws/actions/workflows/deploy.yml/badge.svg)](https://github.com/okTopek/taskflow-aws/actions/workflows/deploy.yml)
![Status](https://img.shields.io/badge/status-v1.0.0--rc1-blue)
![Chmura](https://img.shields.io/badge/chmura-AWS-orange)
![Node](https://img.shields.io/badge/Node.js-24-339933)

**Aplikacja online (Live URL):** <https://d2jy1842lm0dow.cloudfront.net>

Projekt semestralny realizowany w ramach przedmiotu **Projekt zespołowy: Aplikacja w wybranej chmurze publicznej**. Aplikacja jest rozwijana iteracyjnie, a każdy blok zajęć dodaje kolejny element, więc ten plik jest aktualizowany na bieżąco.

## Spis treści

1. [Opis projektu](#opis-projektu)
2. [Zespół](#zespół)
3. [Funkcjonalności](#funkcjonalności)
4. [Architektura](#architektura)
5. [Stos technologiczny](#stos-technologiczny)
6. [Wzorce projektowe](#wzorce-projektowe)
7. [Struktura repozytorium](#struktura-repozytorium)
8. [Quick Start](#quick-start)
9. [Uruchomienie lokalne](#uruchomienie-lokalne)
10. [API Endpoints](#api-endpoints)
11. [Wdrożenie w chmurze](#wdrożenie-w-chmurze)
12. [Bezpieczeństwo](#bezpieczeństwo)
13. [Monitoring i FinOps](#monitoring-i-finops)
14. [Testy](#testy)
15. [Organizacja pracy](#organizacja-pracy)
16. [Harmonogram i status](#harmonogram-i-status)

## Opis projektu

**taskflow-aws** porządkuje pracę w jednym, zawsze aktualnym miejscu. Użytkownik może tworzyć, przeglądać, edytować i usuwać zadania, nadając im status, priorytet i termin. Dane są walidowane po stronie przeglądarki i serwera.

Aplikacja działa w chmurze AWS: frontend jest serwowany z S3 przez CloudFront (HTTPS), backend REST API działa w AWS Lambda, a infrastruktura sieciowa (VPC, podsieci, Security Groups) i baza PostgreSQL w RDS są przygotowane jako izolowana architektura trójwarstwowa. Każda zmiana na gałęzi `main` przechodzi przez CI (testy, skanowanie bezpieczeństwa) i jest automatycznie wdrażana przez GitHub Actions.

**Stan i ograniczenia (zgodnie ze stanem faktycznym):** rejestracja i logowanie (JWT) nie są zaimplementowane, więc API jest publiczne i bez autoryzacji. Backend przechowuje zadania w pamięci funkcji Lambda i nie jest jeszcze połączony z bazą RDS (po restarcie funkcji dane wracają do wartości początkowych).

## Zespół

Projekt realizowany jest samodzielnie, więc jedna osoba pełni funkcję Project Managera i wszystkie role.

| Rola | Osoba | Nr studenta |
|---|---|---|
| PM/DevOps | Krystian Górny | 95668 |
| Frontend | Krystian Górny | 95668 |
| Backend | Krystian Górny | 95668 |
| DBA | Krystian Górny | 95668 |

## Funkcjonalności

Pozycje zaznaczone są zrealizowane i działają na środowisku produkcyjnym.

**Zakres minimalny:**

- [ ] rejestracja i logowanie użytkownika (nie zaimplementowane)
- [x] widok listy zadań
- [x] widok szczegółowy pojedynczego zadania (endpoint `GET /api/tasks/:id`; w interfejsie szczegóły są w wierszu listy)
- [x] operacje CRUD (tworzenie, edycja, usuwanie)
- [x] walidacja danych po stronie klienta i serwera
- [x] komunikacja frontend-backend przez REST API

**Zakres rozszerzony (planowany):**

- [ ] role użytkowników (admin / user)
- [ ] wyszukiwanie, filtrowanie i paginacja
- [ ] historia zmian i statusy zadań
- [x] obsługa błędów i komunikaty dla użytkownika
- [x] integracja z usługami chmurowymi (S3, CloudFront, Lambda, CloudWatch)

## Architektura

Schemat architektury trójwarstwowej w chmurze AWS (przepływ danych: Użytkownik → Web → API → Baza danych):

![Schemat architektury 3-tier](docs/architektura-3tier.png)

| Warstwa | Umiejscowienie | Zasada dostępu |
|---|---|---|
| Dostępowa (Web / Frontend) | podsieć publiczna | dostępna z Internetu |
| Logiki (Backend API) | podsieć prywatna A | bez publicznego IP, ruch tylko z warstwy Web |
| Danych (Database) | podsieć prywatna B | ruch tylko z warstwy aplikacji |

Ostateczny diagram architektury wdrożonej aplikacji (linie przerywane oznaczają elementy przygotowane, ale jeszcze niepodłączone: backend nie łączy się z RDS, a grupy `web-sg` i `app-sg` czekają na serwery EC2):

```mermaid
flowchart LR
    U["Przeglądarka użytkownika"]
    GH["GitHub Actions<br/>CI i CD (OIDC)"]

    subgraph AWS["AWS, region eu-north-1"]
        CF["CloudFront<br/>HTTPS"]
        S3[("S3<br/>pliki frontendu")]
        L["AWS Lambda<br/>Express REST API<br/>Function URL"]
        CW["CloudWatch<br/>Logs i Dashboard"]
        subgraph VPC["VPC, podsieci prywatne"]
            RDS[("PostgreSQL RDS<br/>taskflow-db-sg")]
        end
    end

    U -->|"HTTPS"| CF
    CF -->|"OAC"| S3
    U -->|"HTTPS, REST API, JSON"| L
    L -->|"logi i metryki"| CW
    L -.->|"SQL, port 5432"| RDS
    GH -->|"deploy: S3 sync i update Lambdy"| S3
    GH -->|"deploy"| L
```

Opis przepływu: przeglądarka pobiera aplikację React z CloudFront (pliki leżą w prywatnym buckecie S3, dostępnym tylko przez OAC), a następnie wywołuje REST API w AWS Lambda przez HTTPS. Lambda zapisuje logi i metryki w CloudWatch. Wdrożenia wykonuje GitHub Actions, logując się do AWS przez OIDC (bez kluczy w repozytorium).

Izolacja warstw jest zrealizowana przez podsieci w jednym VPC oraz reguły Security Groups (Web przyjmuje ruch z Internetu, App tylko z Web, baza tylko z App).

## Stos technologiczny

| Obszar | Technologia |
|---|---|
| Chmura | AWS: VPC, S3, CloudFront, Lambda, RDS, Security Groups, IAM, CloudWatch, Budgets |
| Front-end | React 19 (Vite), serwowany z S3 przez CloudFront |
| Back-end | Node.js 24 + Express 5 (REST API), uruchamiany w AWS Lambda (`serverless-http`) |
| Baza danych | PostgreSQL (Amazon RDS), przygotowana w prywatnych podsieciach |
| CI/CD | GitHub Actions (CI, skanowanie TruffleHog i Trivy, CD przez OIDC) |
| Testy | `node:test` (API), Playwright (E2E) |
| Środowisko lokalne | Node.js, opcjonalnie Docker (frontend w kontenerze Nginx) |
| Kontrola wersji i organizacja pracy | Git, GitHub, GitHub Projects |

**Planowane lub poza zakresem obecnej wersji:** uwierzytelnianie JWT + bcrypt, infrastruktura jako kod (Terraform), pełne środowisko Docker Compose oraz połączenie backendu z bazą RDS.

## Wzorce projektowe

- **MVC (Model-View-Controller):** podział aplikacji na model, widok i kontroler.
- **Repository Pattern:** warstwa pośrednicząca między logiką biznesową a źródłem danych.
- **DTO (Data Transfer Object):** proste obiekty do przesyłania danych między frontendem a backendem.

## Struktura repozytorium

Repozytorium ma osobne katalogi dla poszczególnych części projektu:

```text
taskflow-aws/
├── frontend/   # aplikacja React (warstwa dostępowa)
├── backend/    # API Node.js + Express (warstwa logiki)
├── config/     # konfiguracja: przykładowe zmienne środowiskowe (.env.example)
├── docs/       # dokumentacja, deklaracja projektu, schemat architektury
└── README.md
```

Zasada projektu: w kodzie nie zapisujemy na stałe adresów URL ani danych dostępowych, a cała konfiguracja pochodzi ze zmiennych środowiskowych. W katalogu `config/` znajduje się tylko plik `.env.example` z nazwami zmiennych, a prawdziwe dane (hasła, klucze, tokeny) nigdy nie trafią do kontroli wersji.

## Quick Start

Najszybsza droga do działającej aplikacji lokalnie (Git i Node.js 24):

```bash
git clone https://github.com/okTopek/taskflow-aws.git
cd taskflow-aws

# Terminal 1: backend (API na porcie 3000)
cd backend
cp .env.example .env
npm install
npm start

# Terminal 2: frontend (aplikacja na porcie 5173)
cd frontend
cp .env.example .env.local   # ustaw w nim VITE_API_URL=http://localhost:3000/api
npm install
npm run dev
```

Aplikacja będzie dostępna pod adresem `http://localhost:5173`. Wersja produkcyjna działa pod adresem <https://d2jy1842lm0dow.cloudfront.net>. Szczegóły i uruchomienie w kontenerze są w sekcji poniżej.

## Uruchomienie lokalne

Wymagania: Git i Node.js 24 (LTS). Do uruchomienia frontendu w kontenerze potrzebny jest dodatkowo Docker.

**Backend** (API na porcie 3000):

1. Przejdź do katalogu backendu: `cd backend`
2. Skopiuj szablon konfiguracji: `cp .env.example .env` (opcjonalnie, bez pliku serwer użyje domyślnego portu 3000)
3. Zainstaluj zależności: `npm install`
4. Uruchom serwer: `npm start` (tryb deweloperski z automatycznym restartem: `npm run dev`)

Sprawdzenie działania: `http://localhost:3000/api/health` zwraca `{"status":"UP",...}`. Dane zadań są na tym etapie przechowywane w pamięci serwera, więc po restarcie wracają do wartości początkowych.

**Frontend** (aplikacja na porcie 5173):

1. Przejdź do katalogu frontendu: `cd frontend`
2. Utwórz lokalną konfigurację: `cp .env.example .env.local` i ustaw w niej adres API: `VITE_API_URL=http://localhost:3000/api`
3. Zainstaluj zależności: `npm install`
4. Uruchom aplikację: `npm run dev`, a następnie otwórz `http://localhost:5173`

**Frontend w kontenerze** (Nginx na porcie 8080): `docker build -t taskflow-frontend frontend`, a następnie `docker run -p 8080:80 taskflow-frontend`.

Zasada konfiguracji: prawdziwe pliki `.env` i `.env.local` nie trafiają do repozytorium (są w `.gitignore`), a w repozytorium są tylko szablony `.env.example` z placeholderami.

## API Endpoints

Adres bazowy lokalnie: `http://localhost:3000`. Adres bazowy na produkcji: `https://tps4wsvzald47craaqlvsewsyu0tbaig.lambda-url.eu-north-1.on.aws`. Zasób zadań: `/api/tasks`.

**Autoryzacja:** API jest publiczne i nie wymaga logowania ani nagłówka `Authorization` (uwierzytelnianie JWT nie jest zaimplementowane). Dane przesyłane są w formacie JSON (`Content-Type: application/json`), a na produkcji wyłącznie przez HTTPS.

Obiekt zadania:

```json
{ "id": 1, "title": "Założenie konta AWS", "status": "done", "priority": "high", "dueDate": "2026-10-23" }
```

Dozwolone wartości: `status` to `todo`, `in_progress` lub `done`; `priority` to `low`, `medium` lub `high`; `dueDate` ma format `RRRR-MM-DD`.

| Metoda | Endpoint | Opis | Autoryzacja | Body (JSON) | Kody odpowiedzi |
|---|---|---|---|---|---|
| GET | `/health` oraz `/api/health` | Sprawdzenie działania serwera (status UP) | brak | brak | 200 |
| GET | `/api/tasks` | Lista zadań | brak | brak | 200 |
| GET | `/api/tasks/:id` | Szczegóły zadania | brak | brak | 200, 400, 404 |
| POST | `/api/tasks` | Utworzenie zadania | brak | wszystkie pola: `title`, `status`, `priority`, `dueDate` | 201, 400, 413 |
| PUT | `/api/tasks/:id` | Pełna aktualizacja zadania | brak | wszystkie pola | 200, 400, 404, 413 |
| PATCH | `/api/tasks/:id` | Częściowa aktualizacja zadania | brak | wybrane pola | 200, 400, 404, 413 |
| DELETE | `/api/tasks/:id` | Usunięcie zadania | brak | brak | 204, 400, 404 |

Parametr ścieżki `:id` to liczba całkowita większa od zera (identyfikator zadania). Pole `title` ma maksymalnie 100 znaków. Treść żądania większa od limitu daje status 413, a niepoprawny JSON status 400.

Przykład zapytania i odpowiedzi (`POST /api/tasks`, status 201):

```json
{ "title": "Nowe zadanie", "status": "todo", "priority": "low", "dueDate": "2026-11-01" }
```

```json
{ "id": 4, "title": "Nowe zadanie", "status": "todo", "priority": "low", "dueDate": "2026-11-01" }
```

Błędy mają postać `{ "error": "..." }`. Przy niepoprawnych danych (400) odpowiedź zawiera dodatkowo listę `details` z opisem błędnych pól, a dla nieistniejącego zasobu (404) komunikat o braku zadania. Nieoczekiwane błędy serwera kończą się statusem 500.

## Wdrożenie w chmurze

Aplikacja jest wdrożona w regionie `eu-north-1` (Sztokholm), a wdrożenia wykonuje automatycznie GitHub Actions po każdym udanym przebiegu CI na gałęzi `main` (`.github/workflows/deploy.yml`):

| Zadanie | Co robi |
|---|---|
| `deploy-backend` | pakuje backend i aktualizuje funkcję AWS Lambda (`taskflow-api`) |
| `deploy-frontend` | buduje frontend, wysyła pliki do S3 i unieważnia cache CloudFront |
| `healthcheck` | sprawdza `GET /health` na adresie produkcyjnym |
| `e2e-tests` | uruchamia testy API i testy E2E na adresach produkcyjnych |

Pipeline loguje się do AWS przez OIDC (rola IAM o minimalnych uprawnieniach), więc w repozytorium nie ma kluczy dostępowych. Sieć (VPC, podsieci publiczne i prywatne, Security Groups) oraz baza PostgreSQL (RDS) zostały utworzone ręcznie w konsoli AWS, bez Terraform.

## Bezpieczeństwo

Zasada najmniejszych uprawnień: każda warstwa przyjmuje ruch wyłącznie od warstwy bezpośrednio przed nią, a baza danych nie ma żadnego dostępu z Internetu.

**Reguły przychodzące (Inbound) Security Groups:**

| Warstwa | Security Group | Protokół i port | Źródło | Uwagi |
|---|---|---|---|---|
| Web | `taskflow-web-sg` | TCP 80 (HTTP) | `0.0.0.0/0` | publiczny ruch webowy |
| Web | `taskflow-web-sg` | TCP 443 (HTTPS) | `0.0.0.0/0` | publiczny ruch webowy |
| App | `taskflow-app-sg` | TCP 3000 (API) | `taskflow-web-sg` | tylko z warstwy Web |
| Baza danych | `taskflow-db-sg` | TCP 5432 (PostgreSQL) | `taskflow-app-sg` | tylko z warstwy aplikacji |

**Reguły wychodzące (Outbound):** wszystkie trzy grupy mają domyślną regułę wychodzącą zezwalającą na cały ruch wychodzący (all traffic, `0.0.0.0/0`).

Żadna grupa nie ma reguł wpuszczających `0.0.0.0/0` na portach 22 (SSH), 3306, 5432, 27017 ani 8080. Dostęp zarządczy (SSH/RDP) nie jest otwarty.

**Szyfrowanie ruchu i izolacja bazy:**

- Frontend jest serwowany przez CloudFront po HTTPS z certyfikatem Amazon (`*.cloudfront.net`), a cały ruch HTTP jest przekierowywany na HTTPS (kod 301). API (AWS Lambda) jest dostępne wyłącznie przez HTTPS.
- Baza PostgreSQL (RDS) działa w prywatnych podsieciach (`Publicly accessible: No`) i ma prywatny adres IP, więc próba połączenia z Internetu kończy się przekroczeniem czasu.
- Pipeline CD loguje się do AWS przez OIDC, bez kluczy zapisanych w repozytorium, z rolą o minimalnych uprawnieniach.

**Stan na teraz:** frontend działa w S3 + CloudFront, a backend w AWS Lambda, więc grupy `taskflow-web-sg` i `taskflow-app-sg` są przygotowane dla architektury z serwerami (EC2/ALB) i nie są jeszcze przypięte do zasobów. Baza RDS jest chroniona grupą `taskflow-db-sg`, ale backend nie jest jeszcze z nią połączony (dane zadań są w pamięci funkcji).

## Monitoring i FinOps

**Kontrola kosztów (AWS Budgets):**

- Budżet `taskflow-monthly-budget`: koszt miesięczny, limit 10 USD.
- Alerty na rzeczywistym koszcie: 50% (5 USD), 80% (8 USD) i 100% (10 USD), z powiadomieniami e-mail na zweryfikowany adres właściciela projektu.
- Warstwy serverless (Lambda, S3, CloudFront) generują niewielkie koszty, a głównym kosztem jest instancja bazy RDS, którą po zakończeniu pracy można zatrzymać lub usunąć.

**Endpoint `/health`:**

`GET /health` (oraz `GET /api/health`) zwraca status 200 i JSON, np. `{"status":"UP","uptimeSeconds":85,"storage":"in-memory"}`. Pipeline CD używa go w zadaniu Live Healthcheck po każdym wdrożeniu. Połączenie z bazą nie jest jeszcze sprawdzane, bo backend nie jest podłączony do RDS (dane zadań są w pamięci funkcji).

**Logi (CloudWatch Logs):**

Backend zapisuje na standardowe wyjście jedną linię JSON na żądanie: `{"method":"GET","path":"/api/tasks","status":200,"durationMs":5}`. Funkcja Lambda wysyła te linie do CloudWatch Logs, do grupy `/aws/lambda/taskflow-api` (region `eu-north-1`), więc logi są dostępne bez logowania na serwer.

**Dashboard (CloudWatch):**

Dashboard `taskflow-monitoring` (CloudWatch → Dashboards, region `eu-north-1`) zawiera sześć wykresów:

| Wykres | Źródło danych |
|---|---|
| Liczba żądań i błędy | metryki Lambdy `Invocations` i `Errors` |
| Czas odpowiedzi API (średni i p95) | metryka Lambdy `Duration` |
| Żądania HTTP wg kodu statusu (2xx, 4xx, 5xx) | zapytanie Logs Insights na logach aplikacji |
| Pamięć RAM funkcji Lambda | zapytanie Logs Insights (`maxMemoryUsed` z wpisów `REPORT`) |
| CPU bazy RDS | metryka `CPUUtilization` |
| Wolna pamięć RAM bazy RDS | metryka `FreeableMemory` |

## Testy

**Testy API** (`backend/tests/api.test.js`, wbudowany runner Node):

- Lokalnie: `cd backend`, a potem `npm test`. Test sam uruchamia aplikację na wolnym porcie.
- Na produkcji: `LIVE_APP_URL=https://<adres-funkcji-lambda> npm test` (adres bez końcówki `/api`).
- Sprawdzają statusy HTTP (200, 201, 204, 400, 404), nagłówek `application/json`, strukturę zadań oraz cykl POST, GET, PATCH i DELETE (utworzone zadanie jest usuwane po teście).

**Testy E2E** (Playwright, katalog `e2e/`):

- Instalacja: `cd e2e`, `npm install` i `npx playwright install chromium` (na Linuksie z bibliotekami systemowymi: `npx playwright install --with-deps chromium`).
- Lokalnie (wymaga uruchomionego backendu i frontendu): `npm test` w katalogu `e2e`, domyślny adres to `http://localhost:5173`.
- Na produkcji: `LIVE_WEB_URL=https://<domena-cloudfront> npm test`.
- Scenariusze: dodanie zadania przez formularz i sprawdzenie go na liście (z usunięciem po teście) oraz pusty formularz z błędami walidacji. Selektory opierają się na atrybutach `data-testid`.

**Testy w CI/CD i interpretacja wyników:**

Po wdrożeniu produkcyjnym zadanie `e2e-tests` w `.github/workflows/deploy.yml` uruchamia testy API i testy E2E (w trybie bezgłowym) na adresach produkcyjnych.

- Zielone zadanie oznacza, że API i kluczowa ścieżka użytkownika działają po wdrożeniu.
- Czerwone zadanie oznacza błąd: otwórz przebieg w zakładce Actions i sekcję **Artifacts**. Znajdziesz tam `playwright-report` (raport HTML, zapisywany zawsze) oraz `playwright-test-results` (zrzuty ekranu, nagrania wideo i ślady, zapisywane tylko przy błędzie). Artefakty są przechowywane 14 dni.

## Organizacja pracy

- **Zadania:** tablica Kanban w GitHub Projects (kolumny: Todo → In Progress → In Review / PR → Done), a zadania prowadzone jako issues z przypisanym wykonawcą.
- **Gałęzie:** praca na osobnych gałęziach (`feature/...`, `docs/...`), bez commitów bezpośrednio do `main`.
- **Zmiany:** każda zmiana trafia do `main` przez Pull Request, a commity są małe i mają czytelne opisy.

## Harmonogram i status

| Blok | Zakres | Status |
|---|---|---|
| 1 | Start, deklaracja projektu, repozytorium, tablica zadań, szkic architektury | gotowy |
| 2 | Tablica zadań, schemat 3-tier, konfiguracje lokalne, foldery w repo | gotowy |
| 3 | Konto AWS, sieć VPC i podsieci | gotowy |
| 4 | Szkielet aplikacji: serwer aplikacji (prywatna) i warstwa Web (publiczna) | gotowy |
| 5 | Backend, REST API i baza danych | gotowy |
| 6 | Funkcje biznesowe UI i integracja end-to-end | gotowy |
| 7 | GitHub Actions, CI i skanowanie bezpieczeństwa | gotowy |
| 8 | Automatyzacja deploymentu do chmury (CD) | gotowy |
| 9 | Bezpieczeństwo i hardening chmury | gotowy |
| 10 | Optymalizacja kosztowa (FinOps) i monitoring | gotowy |
| 11 | Testy integracyjne i automatyczne testy E2E | gotowy |
| 12 | Code freeze, stabilization i bug fixing | gotowy |
| 13 | Dokumentacja, diagram architektury, README | zaplanowany |
| 14 | Próba generalna, audyt przedfinałowy | zaplanowany |
| 15 | Prezentacja i live demo | zaplanowany |
