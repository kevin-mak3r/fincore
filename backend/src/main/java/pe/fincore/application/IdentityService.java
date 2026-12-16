package pe.fincore.application;

import java.util.*;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pe.fincore.domain.BankUser;
import pe.fincore.infrastructure.UserRepository;

@Service
public class IdentityService {
    public record Profile(UUID id,String email,String displayName,String role) {}
    private final UserRepository users;
    private final JdbcTemplate db;
    private final PasswordEncoder passwords;

    public IdentityService(UserRepository users, JdbcTemplate db, PasswordEncoder passwords) {
        this.users=users; this.db=db; this.passwords=passwords;
    }
    public static String normalize(String email) { return email.strip().toLowerCase(Locale.ROOT); }

    @Transactional
    public Profile register(String email,String password,String displayName) {
        if (password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"La contraseña supera 72 bytes.");
        BankUser user=users.saveAndFlush(new BankUser(normalize(email),passwords.encode(password)));
        db.update("insert into customers(user_id,display_name) values (?,?)",user.getId(),displayName.strip());
        event(user.getId(),"REGISTER");
        return profile(user.getEmail());
    }
    public Profile profile(String email) {
        return db.queryForObject("""
            select u.id,u.email,c.display_name,u.role from users u join customers c on c.user_id=u.id where u.email=?
            """,(r,i)->new Profile(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getString(4)),email);
    }
    @Transactional
    public Profile rename(String email,String name) {
        Profile profile=profile(email);
        db.update("update customers set display_name=? where user_id=?",name.strip(),profile.id());
        db.update("insert into audit_logs(actor_id,action,resource_id) values (?,?,?)",profile.id(),"UPDATE_PROFILE",profile.id());
        return profile(email);
    }
    public void event(UUID id,String name) {
        db.update("insert into security_events(user_id,event) values (?,?)",id,name);
    }
}
