package pl.kartkownia;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PageController {
    private final String mailpitUrl;

    public PageController(@Value("${kartkownia.mailpit-url}") String mailpitUrl) {
        this.mailpitUrl = mailpitUrl;
    }

    @GetMapping("/")
    public String index(Model model) {
        model.addAttribute("mailpitUrl", mailpitUrl);
        return "index";
    }
}
