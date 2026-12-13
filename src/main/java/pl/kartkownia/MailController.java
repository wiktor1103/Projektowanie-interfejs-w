package pl.kartkownia;

import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.regex.Pattern;

/** Wysyłka pojedynczej kartki. Front wywołuje ten endpoint dla każdego adresata, co daje pasek postępu i ponawianie. */
@RestController
@RequestMapping("/api")
public class MailController {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    private final JavaMailSender mailSender;
    private final String from;

    public MailController(JavaMailSender mailSender, @Value("${kartkownia.from}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    public record CardRequest(String to, String subject, String html) {}

    @PostMapping("/wyslij")
    public ResponseEntity<Map<String, Object>> send(@RequestBody CardRequest req) {
        if (req.to() == null || !EMAIL.matcher(req.to().trim()).matches()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false,
                    "message", "Adres e-mail „" + req.to() + "” jest niepoprawny. Sprawdź, czy ma znak @ i domenę, np. jan@firma.pl."));
        }
        if (req.html() == null || req.html().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Kartka jest pusta. Wróć do kroku „Treść” i wpisz życzenia."));
        }
        try {
            MimeMessage msg = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, true, "UTF-8");
            helper.setFrom(from);
            helper.setTo(req.to().trim());
            helper.setSubject(req.subject() == null || req.subject().isBlank() ? "Wesołych Świąt!" : req.subject());
            helper.setText(req.html(), true);
            mailSender.send(msg);
            return ResponseEntity.ok(Map.of("ok", true, "message", "Wysłano"));
        } catch (MailAuthenticationException e) {
            return ResponseEntity.status(502).body(Map.of("ok", false, "message", "Serwer pocztowy odrzucił logowanie. Sprawdź ustawienia poczty."));
        } catch (MailSendException e) {
            return ResponseEntity.status(502).body(Map.of("ok", false,
                    "message", "Nie udało się połączyć z serwerem pocztowym. Upewnij się, że Mailpit działa (docker compose up -d) i spróbuj ponownie."));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("ok", false, "message", "Coś poszło nie tak przy wysyłce. Spróbuj ponownie za chwilę."));
        }
    }
}
