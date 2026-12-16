package pe.fincore.api;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import pe.fincore.application.IdentityService;
import pe.fincore.application.IdentityService.Profile;

@RestController
@RequestMapping("/api")
public class IdentityController {
    record Register(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(min=12,max=72) String password,
                    @NotBlank @Size(max=80) String displayName) {}
    record Login(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=72) String password) {}
    record Rename(@NotBlank @Size(max=80) String displayName) {}
    private final IdentityService ids;
    private final AuthenticationManager manager;
    private final SessionAuthenticationStrategy strategy;
    private final HttpSessionSecurityContextRepository contexts;
    IdentityController(IdentityService ids,AuthenticationManager manager,SessionAuthenticationStrategy strategy,HttpSessionSecurityContextRepository contexts) {
        this.ids=ids; this.manager=manager; this.strategy=strategy; this.contexts=contexts;
    }
    @GetMapping("/auth/csrf") Map<String,String> csrf(CsrfToken token) {
        return Map.of("headerName",token.getHeaderName(),"token",token.getToken());
    }
    @PostMapping("/auth/register") @ResponseStatus(HttpStatus.CREATED)
    Profile register(@Valid @RequestBody Register body,HttpServletRequest req,HttpServletResponse res) {
        if (java.util.Set.of(pe.fincore.infrastructure.DemoSeeder.DEMO,pe.fincore.infrastructure.DemoSeeder.ADMIN).contains(IdentityService.normalize(body.email()))) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.CONFLICT,"Dirección reservada.");
        Profile profile=ids.register(body.email(),body.password(),body.displayName());
        establish(profile.email(),body.password(),req,res);
        return profile;
    }
    @PostMapping("/auth/login") Profile login(@Valid @RequestBody Login body,HttpServletRequest req,HttpServletResponse res) {
        String email=IdentityService.normalize(body.email());
        establish(email,body.password(),req,res);
        Profile profile=ids.profile(email);
        ids.event(profile.id(),"LOGIN");
        return profile;
    }
    private void establish(String email,String password,HttpServletRequest req,HttpServletResponse res) {
        Authentication auth;
        try {
            auth=manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(email,password));
        } catch (BadCredentialsException e) {
            ids.event(null,"LOGIN_FAILURE");
            throw e;
        }
        strategy.onAuthentication(auth,req,res);
        var context=SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context,req,res);
    }
    @PostMapping("/auth/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(Authentication auth,HttpServletRequest req,HttpServletResponse res) {
        ids.event(ids.profile(auth.getName()).id(),"LOGOUT");
        new SecurityContextLogoutHandler().logout(req,res,auth);
    }
    @GetMapping("/me") Profile me(Authentication auth) {return ids.profile(auth.getName());}
    @PatchMapping("/me") Profile rename(Authentication auth,@Valid @RequestBody Rename body) {return ids.rename(auth.getName(), body.displayName());}
}
