package pl.kartkownia;

import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.web.bind.annotation.*;

import org.springframework.core.io.ClassPathResource;

import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Wysyłka pojedynczej kartki. Front wywołuje ten endpoint dla każdego adresata, co daje pasek postępu i ponawianie. */
@RestController
@RequestMapping("/api")
public class MailController {

    /** Obrazki kartek z /cards/*.png osadzamy w mailu jako załączniki inline (cid:), żeby wyświetlały się w Gmailu i Outlooku. */
    private static final Pattern CARD_IMG = Pattern.compile("src=\"[^\"]*/cards/([a-z]+)\\.png\"");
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
            Set<String> images = new LinkedHashSet<>();
            Matcher m = CARD_IMG.matcher(req.html());
            StringBuilder html = new StringBuilder();
            while (m.find()) {
                String name = m.group(1);
                if (new ClassPathResource("static/cards/" + name + ".png").exists()) {
                    images.add(name);
                    m.appendReplacement(html, "src=\"cid:card-" + name + "\"");
                } else {
                    m.appendReplacement(html, "src=\"\"");
                }
            }
            m.appendTail(html);
            helper.setText(html.toString(), true);
            for (String name : images) {
                helper.addInline("card-" + name, new ClassPathResource("static/cards/" + name + ".png"), "image/png");
            }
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
