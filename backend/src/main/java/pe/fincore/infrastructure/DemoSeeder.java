package pe.fincore.infrastructure;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.boot.*;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pe.fincore.application.*;

@Component
public class DemoSeeder implements ApplicationRunner {
    public static final String DEMO="demo@fincore.example", ADMIN="admin@fincore.example";
    private final Environment env;
    private final IdentityService identities;
    private final BankingService bank;
    private final UserRepository users;
    private final JdbcTemplate db;
    DemoSeeder(Environment env,IdentityService identities,BankingService bank,UserRepository users,JdbcTemplate db) {
        this.env=env; this.identities=identities; this.bank=bank; this.users=users; this.db=db;
    }
    @Override @Transactional public void run(ApplicationArguments args) {
        String demo=env.getProperty("FINCORE_DEMO_PASSWORD");
        String admin=env.getProperty("FINCORE_ADMIN_PASSWORD");
        if((demo==null || demo.isEmpty()) && (admin==null || admin.isEmpty())) return;
        db.queryForList("select pg_advisory_xact_lock(42941614)");
        if(shouldSeed(DEMO,demo)) {
            identities.register(DEMO,demo,"Valeria Mendoza");
            UUID a=bank.open(DEMO,"Cuenta principal","PEN").id();
            UUID b=bank.open(DEMO,"Fondo de reserva","PEN").id();
            if (env.getProperty("FINCORE_DEMO_ACTIVITY", Boolean.class, false)) {
                String[] amounts = {"92.00", "45.80", "120.00", "39.90", "76.00", "148.25", "52.10", "95.00", "125.00"};
                for (int i = 0; i < amounts.length; i++) {
                    boolean incoming = i % 2 == 0;
                    bank.send(DEMO, incoming ? b : a, incoming ? a : b,
                            new BigDecimal(amounts[i]), UUID.randomUUID());
                }
            }
            bank.send(DEMO,a,b,new BigDecimal("170.50"),UUID.randomUUID());
            bank.send(DEMO,b,a,new BigDecimal("60.00"),UUID.randomUUID());
            bank.send(DEMO,a,b,new BigDecimal("215.00"),UUID.randomUUID());
        }
        if(shouldSeed(ADMIN,admin)) {
            var profile=identities.register(ADMIN,admin,"Administración FinCore");
            var administrator=users.findById(profile.id()).orElseThrow();
            administrator.grantAdministration();
            users.flush();
            identities.event(profile.id(),"DEMO_ADMIN_PROVISIONED");
        }
    }
    private boolean shouldSeed(String email,String password) {
        if(password==null || password.isEmpty() || users.findByEmail(email).isPresent()) return false;
        if(password.isBlank() || password.length()<12 || password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new IllegalArgumentException("Contraseña de demostración inválida.");
        return true;
    }
}
