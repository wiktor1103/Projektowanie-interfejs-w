# Kartkownia

Aplikacja webowa do tworzenia i masowej wysyłki spersonalizowanych kartek świątecznych e-mailem.
Java 21 + Spring Boot 3 (Web, Thymeleaf, Mail), HTML/CSS/JS, Mailpit jako lokalny serwer SMTP.

Projekt ekranów, przepływu i architektury (z diagramami): [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md).

## Uruchomienie (wystarczy Docker)

```bash
docker compose up -d --build
```

- aplikacja: http://localhost:8080
- skrzynka Mailpit: http://localhost:8026

Domyślnie wiadomości trafiają do testowego Mailpit.

### Wysyłka na prawdziwe adresy

Skopiuj `.env.example` jako `.env`, wpisz dane serwera SMTP (np. Gmail z hasłem aplikacji) i uruchom ponownie:
`docker compose up -d --build`. Plik `.env` nie trafia do repozytorium.

Bez Dockera dla aplikacji (wymaga Javy 21 i Mavena): `docker compose up -d mailpit`, potem `mvn spring-boot:run`.

## Kreator

1. **Adresaci** – CSV przeciągnij i upuść lub z przycisku (separator `;` lub `,`, UTF-8, także pliki z polskiego Excela),
   mapowanie kolumn, walidacja (błędny e-mail, puste pola, duplikaty), poprawianie i usuwanie wierszy w tabeli.
   Przycisk „użyj przykładowych danych” wczytuje dane testowe.
2. **Szablon** – trzy motywy (Klasyczny, Nowoczesny, Z humorem) z prawdziwą miniaturą.
3. **Treść** – tabela reguł rola × płeć, edytor z polami `{zwrot}`, `{imie}`, `{nazwisko}`, `{rola}`;
   odmiana Drogi/Droga, programista/programistka, wersja neutralna przy braku roli lub płci.
4. **Podgląd** – kartka dla konkretnego adresata, strzałki (również klawiatura), widok komputer/telefon.
5. **Wysyłka** – test na własny adres, potwierdzenie z liczbą adresatów, pasek postępu, raport i ponowienie nieudanych.

Stan kreatora zapisuje się w przeglądarce, więc cofanie się i odświeżenie strony nie gubią danych.

## Struktura

- `src/main/java/pl/kartkownia/PageController.java` – strona kreatora (Thymeleaf)
- `src/main/java/pl/kartkownia/MailController.java` – `POST /api/wyslij`, wysyłka przez Spring Mail, błędy po polsku
- `src/main/resources/templates/index.html` – widok kreatora
- `src/main/resources/static/css/app.css` – design system (tokeny, komponenty, responsywność)
- `src/main/resources/static/js/app.js` – import CSV, walidacja, personalizacja, podgląd, wysyłka
