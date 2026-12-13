# Kartkownia

Aplikacja webowa do tworzenia i masowej wysyłki spersonalizowanych kartek świątecznych e-mailem.
Java 21 + Spring Boot 3 (Web, Thymeleaf, Mail), HTML/CSS/JS, Mailpit jako lokalny serwer SMTP.

Projekt ekranów, przepływu i architektury (z diagramami): [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md).

## Uruchomienie

```bash
docker compose up -d          # Mailpit: SMTP na 1025, skrzynka na http://localhost:8025
mvn spring-boot:run           # aplikacja na http://localhost:8080
```

Żadne prawdziwe maile nie wychodzą – wszystko trafia do Mailpit.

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
