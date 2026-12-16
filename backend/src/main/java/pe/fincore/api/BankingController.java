package pe.fincore.api;

import java.math.BigDecimal;
import java.util.*;
import java.security.Principal;
import java.io.IOException;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import pe.fincore.application.BankingService;
import pe.fincore.application.BankingService.*;

@RestController
@RequestMapping("/api")
public class BankingController {
    record Open(@NotBlank @Size(max=80) String name,@NotNull @Pattern(regexp="PEN") String currency) {}
    record Send(@NotNull UUID sourceId,@NotNull UUID destinationId,@NotNull @DecimalMin("0.01") @Digits(integer=17,fraction=2) BigDecimal amount) {}
    private final BankingService bank;
    BankingController(BankingService bank) { this.bank=bank; }
    @GetMapping("/accounts") List<Account> accounts(Principal p) { return bank.accounts(p.getName()); }
    @PostMapping("/accounts") @ResponseStatus(HttpStatus.CREATED)
    Account open(Principal p,@Valid @RequestBody Open body) { return bank.open(p.getName(),body.name(),body.currency()); }
    @GetMapping("/accounts/{id}") Account account(Principal p,@PathVariable UUID id) { return bank.account(p.getName(),id); }
    @PostMapping("/transfers") Transfer send(Principal p,@Valid @RequestBody Send body,@RequestHeader("Idempotency-Key") UUID key) {
        return bank.send(p.getName(),body.sourceId(),body.destinationId(),body.amount(),key);
    }
    @GetMapping("/transfers/{id}") Transfer transfer(Principal p,@PathVariable UUID id) {return bank.transfer(p.getName(),id);}
    @GetMapping("/accounts/{id}/movements") Page<Transfer> movements(Principal p,@PathVariable UUID id,
        @RequestParam(defaultValue="") @Size(max=128) String q,@RequestParam(defaultValue="0") @Min(0) int page,
        @RequestParam(defaultValue="20") @Min(1) @Max(100) int size) { return bank.movements(p.getName(),id,q,page,size); }
    @GetMapping("/accounts/{id}/report") Report report(Principal p,@PathVariable UUID id,
        @RequestParam java.time.LocalDate from,@RequestParam java.time.LocalDate to) {
        return bank.report(p.getName(),id,from,to);
    }
    @GetMapping("/accounts/{id}/statement") void statement(Principal p,@PathVariable UUID id,HttpServletResponse response) throws IOException {
        bank.account(p.getName(),id);
        response.setContentType("text/csv;charset=UTF-8");
        response.setHeader("Content-Disposition","attachment; filename=extracto-"+id+".csv");
        bank.statement(p.getName(),id,response.getWriter());
    }
    @GetMapping("/admin/audit") List<Event> audit(@RequestParam(defaultValue="0") @Min(0) int page,@RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return bank.audit(false,page,size);
    }
    @GetMapping("/admin/security") List<Event> security(@RequestParam(defaultValue="0") @Min(0) int page,@RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return bank.audit(true,page,size);
    }
}
