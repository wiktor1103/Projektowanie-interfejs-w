# Kartkownia – ekrany, przepływ użytkownika i architektura

Aplikacja webowa do tworzenia i masowej wysyłki spersonalizowanych kartek świątecznych e-mailem.
Dokument opisuje propozycję rozwiązania przed rozpoczęciem implementacji.

**Stos:** Java 21 · Spring Boot 3 (Web, Thymeleaf, Validation, Mail) · HTML/CSS/JS (bez frameworka) · Mailpit w Dockerze jako lokalny serwer SMTP.
**Założenia:** jedna kampania naraz, dane trzymane w sesji użytkownika (bez bazy danych i bez logowania), żadne prawdziwe maile nie wychodzą poza Mailpit.

---

## 1. Lista ekranów

| # | Ekran | Adres | Cel |
|---|-------|-------|-----|
| 0 | Start | `/` | Krótkie wprowadzenie, przycisk „Utwórz kartki”. Jeśli w sesji jest kampania – „Kontynuuj” lub „Zacznij od nowa”. |
| 1 | Import adresatów | `/kreator/adresaci` | Wgranie CSV, mapowanie kolumn, tabela z walidacją i edycją w miejscu. |
| 2 | Wybór szablonu | `/kreator/szablon` | Miniatury motywów: Klasyczny, Nowoczesny, Z humorem. |
| 3 | Personalizacja | `/kreator/tresc` | Edytor treści z placeholderami i tabelą reguł rola × płeć. |
| 4 | Podgląd | `/kreator/podglad` | Podgląd kartki dla wybranego adresata, strzałki ←/→, przełącznik komputer/telefon. |
| 5 | Wysyłka | `/kreator/wysylka` | Wysyłka testowa, potwierdzenie, pasek postępu, raport końcowy z ponowieniem. |

Każdy ekran kreatora ma wspólny układ:

```
┌───────────────────────────────────────────────────────────────┐
│  ❄ Kartkownia                                     [Zacznij od nowa] │
├───────────────────────────────────────────────────────────────┤
│  ① Adresaci ─── ② Szablon ─── ③ Treść ─── ④ Podgląd ─── ⑤ Wysyłka │  ← pasek kroków (nav, aria-current="step")
├───────────────────────────────────────────────────────────────┤
│                                                               │
│                    TREŚĆ BIEŻĄCEGO KROKU                      │
│                                                               │
├───────────────────────────────────────────────────────────────┤
│  [← Wstecz]                                       [Dalej →]   │
└───────────────────────────────────────────────────────────────┘
```

### 1.1 Ekran 1 – Import adresatów

```
┌ Strefa upuszczania ─────────────────────────────────────────┐
│   Przeciągnij plik CSV tutaj albo  [Wybierz plik]            │
│   Obsługujemy separatory ; i , oraz polskie znaki (UTF-8).   │
└─────────────────────────────────────────────────────────────┘
Mapowanie kolumn:  Imię [imie ▾]  Nazwisko [nazwisko ▾]  E-mail [email ▾]  Rola [rola ▾]  Płeć [plec ▾]

Podsumowanie: 48 poprawnych · 2 do poprawy · 1 duplikat     [Pokaż tylko błędne ☐]
┌────┬────────┬───────────┬──────────────────────┬────────────┬──────┬──────────────────────┐
│ #  │ Imię   │ Nazwisko  │ E-mail               │ Rola       │ Płeć │ Status               │
├────┼────────┼───────────┼──────────────────────┼────────────┼──────┼──────────────────────┤
│ 1  │ Anna   │ Kowalska  │ anna.kowalska@ex…    │ programista│ K    │ ✓ OK                 │
│ 3  │ Ola    │ Wiśniewska│ ola.w@example        │ —          │ K    │ ⚠ Adres e-mail jest  │
│    │        │           │ [pole edytowalne]    │            │      │   niepełny           │
└────┴────────┴───────────┴──────────────────────┴────────────┴──────┴──────────────────────┘
```

* Stany: **pusty** (sama strefa upuszczania i link „Pobierz przykładowy CSV”), **ładowanie** (wczytywanie pliku), **sukces** (tabela + podsumowanie), **błąd** („Ten plik nie wygląda na CSV. Zapisz arkusz jako »CSV UTF-8« i spróbuj ponownie.”).
* Przycisk „Dalej” jest aktywny, gdy jest co najmniej jeden poprawny adresat. Błędne wiersze można poprawić albo pominąć (wtedy nie dostaną kartki – informujemy o tym wprost).

### 1.2 Ekran 2 – Wybór szablonu

Trzy karty z miniaturą (prawdziwy render kartki z przykładowymi danymi) jako grupa `radio` – wybór strzałkami i spacją. Stan pusty nie występuje: domyślnie zaznaczony jest „Klasyczny”.

### 1.3 Ekran 3 – Personalizacja

```
Tabela reguł (rola × płeć)                     Edytor treści dla: [programista / K ▾]
┌─────────────┬─────────┬─────────┬─────────┐  ┌──────────────────────────────────────┐
│ Rola        │ K       │ M       │ brak    │  │ {Drogi} {imie},                       │
├─────────────┼─────────┼─────────┼─────────┤  │ życzę Ci zero bugów na produkcji i    │
│ programista │ ✎ własna│ ✎ własna│ ✎       │  │ samych zielonych buildów!             │
│ tester      │ ✎       │ ✎       │ ✎       │  └──────────────────────────────────────┘
│ manager     │ ✎       │ ✎       │ ✎       │  Wstaw: [{imie}] [{nazwisko}] [{rola}]
│ HR, grafik  │ …       │ …       │ …       │         [{Drogi}] [{zwrot}]
│ (brak roli) │ neutral │ neutral │ neutral │  [Przywróć domyślną treść]
└─────────────┴─────────┴─────────┴─────────┘
```

* Każda komórka ma gotową domyślną treść, więc użytkownik nie musi niczego pisać.
* Placeholdery odmieniane przez płeć: `{Drogi}` → Drogi / Droga / Drogi(-a) → w wersji neutralnej „Witaj”; `{rola}` → programista / programistka.
* Walidacja na żywo: nieznany placeholder („Nie znamy pola {imię2}. Dostępne pola: …”).

### 1.4 Ekran 4 – Podgląd

`[←] Anna Kowalska (1 z 50) [→]` · przełącznik `[🖥 Komputer] [📱 Telefon]` · podgląd w `iframe` o szerokości 640 px lub 375 px. Obok: „Użyta reguła: programista × K”. Strzałki działają także z klawiatury.

### 1.5 Ekran 5 – Wysyłka

1. **Wysyłka testowa** – pole „Twój e-mail” + wybór adresata, którego dane wstawić → komunikat „Wysłano. Sprawdź skrzynkę (Mailpit: localhost:8025)”.
2. **Wysyłka masowa** – przycisk otwiera okno potwierdzenia (`role="dialog"`, fokus w środku): „Wyślesz 48 kartek. Tej operacji nie da się cofnąć.”
3. **Postęp** – `<progress>` + tekst „Wysłano 21 z 48” w regionie `aria-live="polite"`.
4. **Raport** – „Wysłano: 46 · Błędy: 2”, lista błędów zrozumiałym językiem („Serwer odrzucił adres jan@firma.pl”) i przycisk „Ponów nieudane”.

---

## 2. Przepływ użytkownika

```mermaid
flowchart TD
    A([Start]) --> B[Ekran 1: Import CSV]
    B --> C{Plik poprawny?}
    C -- nie --> B1[Komunikat błędu<br/>i wskazówka] --> B
    C -- tak --> D[Mapowanie kolumn<br/>i tabela z walidacją]
    D --> E{Są błędne wiersze?}
    E -- tak --> F[Popraw w tabeli<br/>lub pomiń] --> D
    E -- nie --> G[Ekran 2: Wybór szablonu]
    G --> H[Ekran 3: Treść i reguły rola × płeć]
    H --> I[Ekran 4: Podgląd<br/>komputer / telefon]
    I --> J[Ekran 5: Wysyłka testowa]
    J --> K{Wynik OK?}
    K -- nie --> H
    K -- tak --> L[Potwierdzenie<br/>liczby adresatów]
    L -- Anuluj --> J
    L -- Wyślij --> M[Pasek postępu]
    M --> N[Raport: wysłane / błędy]
    N --> O{Są błędy?}
    O -- tak --> P[Ponów nieudane] --> M
    O -- nie --> Q([Koniec])
```

### 2.1 Nawigacja kreatora (cofanie bez utraty danych)

Dane każdego kroku zapisywane są w obiekcie kampanii w sesji **przy każdym przejściu** (również „Wstecz” i kliknięciu kroku na pasku). Krok na pasku jest klikalny, jeśli wszystkie wcześniejsze kroki są kompletne.

```mermaid
stateDiagram-v2
    [*] --> Adresaci
    Adresaci --> Szablon: ≥1 poprawny adresat
    Szablon --> Tresc
    Tresc --> Podglad
    Podglad --> Wysylka
    Szablon --> Adresaci: Wstecz
    Tresc --> Szablon: Wstecz
    Podglad --> Tresc: Wstecz
    Wysylka --> Podglad: Wstecz (przed wysyłką masową)
    Wysylka --> Wysylanie: Potwierdź
    Wysylanie --> Raport
    Raport --> Wysylanie: Ponów nieudane
    Raport --> [*]
```

---

## 3. Architektura

### 3.1 Widok komponentów

```mermaid
flowchart LR
    subgraph Przegladarka
        UI[Strony Thymeleaf<br/>+ CSS design system<br/>+ JS: drag&drop, edycja tabeli,<br/>podgląd, postęp]
    end

    subgraph SpringBoot[Spring Boot]
        direction TB
        WC[WizardController<br/>strony kreatora]
        API[ApiController<br/>JSON: walidacja, podgląd, status]
        CS[CampaignSession<br/>@SessionScope]
        CSV[CsvImportService<br/>wykrywanie separatora, BOM, UTF-8]
        VAL[RecipientValidator<br/>e-mail, puste pola, duplikaty]
        PER[PersonalizationService<br/>reguły rola × płeć, odmiana]
        REN[CardRenderer<br/>Thymeleaf → HTML e-maila]
        SND[MailSendingService<br/>@Async, JavaMailSender]
        JOB[SendJobRegistry<br/>postęp i wyniki]
    end

    subgraph Docker
        MP[(Mailpit<br/>SMTP :1025<br/>UI :8025)]
    end

    UI -- HTTP/HTML --> WC
    UI -- fetch JSON --> API
    WC --> CS
    API --> CS
    WC --> CSV --> VAL
    API --> VAL
    API --> REN
    REN --> PER
    SND --> REN
    SND --> JOB
    API --> JOB
    SND -- SMTP --> MP
```

### 3.2 Struktura pakietów

```
pl.kartkownia
├── KartkowniaApplication.java
├── web
│   ├── WizardController.java        // GET/POST /kreator/** – renderuje kroki, zapisuje dane w sesji
│   ├── ApiController.java           // /api/** – walidacja wiersza, podgląd, start wysyłki, status
│   └── GlobalErrorHandler.java      // @ControllerAdvice – błędy w języku laika
├── campaign
│   ├── CampaignSession.java         // @SessionScope – stan jednej kampanii
│   ├── Recipient.java, Gender.java, ValidationIssue.java
│   └── TemplateTheme.java           // CLASSIC, MODERN, HUMOR
├── importer
│   ├── CsvImportService.java        // Apache Commons CSV
│   └── RecipientValidator.java
├── personalization
│   ├── MessageRule.java             // (rola, płeć) → treść
│   ├── DefaultRules.java            // gotowe życzenia dla 5 ról × 3 wariantów
│   ├── GrammarForms.java            // Drogi/Droga, programista/programistka
│   └── PersonalizationService.java  // wybór reguły + podstawienie placeholderów
├── rendering
│   └── CardRenderer.java            // ten sam szablon dla podglądu i e-maila
└── mail
    ├── MailSendingService.java      // @Async, pula wątków, limit tempa
    ├── SendJob.java, SendResult.java
    └── SendJobRegistry.java
resources/
├── templates/kreator/*.html         // ekrany 1–5 + fragmenty (pasek kroków, alerty)
├── templates/cards/{classic,modern,humor}.html   // szablony e-maili (tabele, inline CSS)
├── static/css/tokens.css, components.css
└── static/js/*.js
```

### 3.3 Model danych

```mermaid
classDiagram
    class CampaignSession {
        List~Recipient~ recipients
        ColumnMapping mapping
        TemplateTheme theme
        Map~RuleKey,String~ rules
        String subject
        SendJob currentJob
        boolean isStepComplete(int step)
    }
    class Recipient {
        int rowNumber
        String firstName
        String lastName
        String email
        String role
        Gender gender
        List~ValidationIssue~ issues
        boolean skipped
        boolean isValid()
    }
    class Gender {
        <<enumeration>>
        K
        M
        NIEZNANA
    }
    class RuleKey {
        String role
        Gender gender
    }
    class TemplateTheme {
        <<enumeration>>
        KLASYCZNY
        NOWOCZESNY
        Z_HUMOREM
    }
    class SendJob {
        UUID id
        int total
        AtomicInteger sent
        List~SendResult~ results
        Status status
    }
    class SendResult {
        Recipient recipient
        boolean success
        String userMessage
    }
    CampaignSession "1" --> "*" Recipient
    CampaignSession --> TemplateTheme
    CampaignSession "1" --> "*" RuleKey
    CampaignSession --> "0..1" SendJob
    SendJob "1" --> "*" SendResult
    Recipient --> Gender
```

### 3.4 Wybór treści (personalizacja)

```mermaid
flowchart TD
    A[Adresat] --> B{Rola znana<br/>w regułach?}
    B -- tak --> C{Płeć K/M?}
    B -- nie --> D{Płeć K/M?}
    C -- tak --> E[Reguła rola × płeć]
    C -- nie --> F[Reguła rola × neutralna]
    D -- tak --> G[Reguła ogólna × płeć]
    D -- nie --> H[Reguła ogólna × neutralna]
    E & F & G & H --> I[Podstaw placeholdery:<br/>imie, nazwisko, Drogi, rola]
    I --> J[Wstaw do szablonu graficznego]
```

Normalizacja danych wejściowych: rola – małe litery, bez spacji na końcach („Programistka” → programista + K); płeć – akceptujemy `K`, `M`, `kobieta`, `mężczyzna`, `F`; wszystko inne → wersja neutralna.

### 3.5 Wysyłka masowa – sekwencja

```mermaid
sequenceDiagram
    actor U as Użytkownik
    participant B as Przeglądarka (JS)
    participant A as ApiController
    participant S as MailSendingService (@Async)
    participant R as SendJobRegistry
    participant M as Mailpit (SMTP)

    U->>B: Klik „Wyślij do 48 osób”
    B->>U: Okno potwierdzenia
    U->>B: Potwierdź
    B->>A: POST /api/wysylka
    A->>R: utwórz SendJob
    A->>S: start(job) asynchronicznie
    A-->>B: 202 Accepted {jobId}
    loop dla każdego adresata
        S->>S: render kartki (CardRenderer)
        S->>M: wyślij przez JavaMailSender
        M-->>S: OK / błąd
        S->>R: zapisz wynik, sent++
    end
    loop co 500 ms
        B->>A: GET /api/wysylka/{jobId}
        A->>R: odczyt postępu
        A-->>B: {sent, total, failed, status}
        B->>U: pasek postępu + aria-live
    end
    B->>U: Raport: wysłane / błędy
    U->>B: „Ponów nieudane”
    B->>A: POST /api/wysylka/{jobId}/ponow
```

### 3.6 Endpointy

| Metoda | Adres | Opis |
|---|---|---|
| GET | `/kreator/{krok}` | Renderuje krok kreatora (Thymeleaf). |
| POST | `/kreator/adresaci/plik` | Upload CSV (multipart) → parsowanie, walidacja. |
| POST | `/kreator/{krok}` | Zapis danych kroku i przejście dalej/wstecz (PRG). |
| PATCH | `/api/adresaci/{wiersz}` | Poprawka komórki w tabeli → zwraca wynik walidacji wiersza. |
| GET | `/api/podglad/{indeks}?tryb=mobile` | HTML kartki dla adresata. |
| POST | `/api/wysylka/test` | Wysyłka testowa na podany adres. |
| POST | `/api/wysylka` | Start wysyłki masowej → `jobId`. |
| GET | `/api/wysylka/{jobId}` | Postęp i wyniki. |
| POST | `/api/wysylka/{jobId}/ponow` | Ponowienie nieudanych. |

### 3.7 Uruchomienie lokalne

```yaml
# docker-compose.yml
services:
  mailpit:
    image: axllent/mailpit
    ports: ["1025:1025", "8025:8025"]
```

```properties
# application.properties
spring.mail.host=localhost
spring.mail.port=1025
spring.servlet.multipart.max-file-size=2MB
```

Mailpit przechwytuje każdą wiadomość – podgląd na http://localhost:8025.

---

## 4. Design system i jakość interfejsu

* **Kolory (tokeny CSS):** głęboka zieleń jodłowa `#1F4D3A` (główny), ciepła czerwień `#A3262A` (akcent), złamana biel `#FBF8F3` (tło), grafit `#22272B` (tekst). Wszystkie pary tekst/tło sprawdzone pod kątem kontrastu WCAG AA (≥ 4,5:1). Kolory stanów: sukces, ostrzeżenie, błąd – zawsze z ikoną i tekstem, nie samym kolorem.
* **Typografia:** szeryfowy krój do nagłówków (świąteczny charakter), bezszeryfowy do interfejsu; skala 14/16/20/28/36 px.
* **Komponenty:** przycisk (główny, drugorzędny, tekstowy), pole z etykietą i komunikatem błędu, alert, karta wyboru, tabela, pasek kroków, okno dialogowe, pasek postępu, strefa upuszczania.
* **Klimat:** subtelne motywy (gałązka, delikatne płatki śniegu w tle nagłówka), bez migających animacji; `prefers-reduced-motion` respektowane.
* **Responsywność:** mobile-first; na telefonie pasek kroków zwija się do „Krok 2 z 5: Szablon”, tabela adresatów przechodzi w układ kart.
* **Dostępność:** `<label>` dla każdego pola, `aria-describedby` dla komunikatów błędów, `aria-invalid` w błędnych komórkach, `aria-live` dla postępu i wyników, widoczny focus, pełna obsługa klawiaturą (strefa upuszczania jest też przyciskiem), `lang="pl"`.
* **Stany:** każdy ekran ma zaprojektowane stany pusty / ładowanie / sukces / błąd; komunikaty mówią, co się stało i co zrobić dalej.

## 5. Plan implementacji

1. **Szkielet i design system** – projekt Spring Boot, docker-compose z Mailpit, tokeny CSS, układ kreatora z paskiem kroków i sesją kampanii.
2. **Import adresatów** – parsowanie CSV, mapowanie kolumn, walidacja i edycja w tabeli.
3. **Szablony, personalizacja i podgląd** – 3 szablony e-maili, reguły rola × płeć z odmianą, podgląd komputer/telefon.
4. **Wysyłka i dopracowanie** – wysyłka testowa i masowa, postęp, raport z ponowieniem; przegląd dostępności, testy jednostkowe (CSV, walidacja, personalizacja).

## 6. Stan realizacji (wersja 1.0)

W pierwszej wersji, ze względu na termin, część logiki działa w przeglądarce (`static/js/app.js`): parsowanie CSV, walidacja,
personalizacja i render kartki. Stan kampanii trzyma `localStorage` zamiast sesji serwera. Backend Spring Boot serwuje widok
Thymeleaf i wysyła pojedyncze kartki przez `POST /api/wyslij` (Spring Mail → Mailpit). Front wysyła kartki po kolei
(3 równolegle), co daje pasek postępu, raport i ponawianie nieudanych. Przeniesienie personalizacji na serwer
(zgodnie z sekcją 3) to naturalny następny krok.
