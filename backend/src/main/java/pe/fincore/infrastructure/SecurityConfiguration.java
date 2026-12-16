package pe.fincore.infrastructure;

import org.springframework.context.annotation.*;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.*;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;
import org.springframework.security.web.csrf.*;
import org.springframework.security.web.authentication.session.*;
import java.util.List;

@Configuration
public class SecurityConfiguration {
    @Bean PasswordEncoder passwords() { return new BCryptPasswordEncoder(12); }
    @Bean HttpSessionSecurityContextRepository contexts() { return new HttpSessionSecurityContextRepository(); }
    @Bean HttpSessionCsrfTokenRepository csrfTokens() { return new HttpSessionCsrfTokenRepository(); }
    @Bean SessionAuthenticationStrategy sessionStrategy(HttpSessionCsrfTokenRepository csrf) {
        return new CompositeSessionAuthenticationStrategy(List.of(new ChangeSessionIdAuthenticationStrategy(), new CsrfAuthenticationStrategy(csrf)));
    }
    @Bean AuthenticationManager authenticationManager(UserRepository users,PasswordEncoder passwords) {
        UserDetailsService lookup = email -> users.findByEmail(email)
            .map(u -> User.withUsername(u.getEmail()).password(u.getPasswordHash()).roles(u.getRole()).build())
            .orElseThrow(()->new UsernameNotFoundException("Credenciales inválidas"));
        var provider=new DaoAuthenticationProvider(lookup);
        provider.setPasswordEncoder(passwords);
        return new ProviderManager(provider);
    }
    @Bean SecurityFilterChain filterChain(HttpSecurity http,HttpSessionSecurityContextRepository contexts,HttpSessionCsrfTokenRepository tokens) throws Exception {
        return http.securityContext(c->c.securityContextRepository(contexts))
            .csrf(c->c.csrfTokenRepository(tokens))
            .authorizeHttpRequests(a->a.requestMatchers("/api/auth/csrf","/api/auth/login","/api/auth/register","/actuator/health","/actuator/health/**","/error").permitAll()
              .requestMatchers("/api/admin/**","/actuator/**").hasRole("ADMIN").anyRequest().authenticated())
            .logout(l->l.disable()).requestCache(c->c.disable())
            .exceptionHandling(x->x.authenticationEntryPoint((req,res,e)->{
                res.setStatus(401); res.setContentType(MediaType.APPLICATION_JSON_VALUE); res.getWriter().print("{\"message\":\"Inicia sesión para continuar.\"}");
            }).accessDeniedHandler((req,res,e)->{
                res.setStatus(403); res.setContentType(MediaType.APPLICATION_JSON_VALUE); res.getWriter().print("{\"message\":\"Acceso denegado.\"}");
            })).build();
    }
}
