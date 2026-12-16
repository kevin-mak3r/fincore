package pe.fincore.infrastructure;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE+5)
public class RequestFilter extends OncePerRequestFilter {
    private final byte[] proxyKey;

    public RequestFilter(org.springframework.core.env.Environment env) {
        String key = env.getProperty("FINCORE_PROXY_SECRET", "");
        boolean required = env.matchesProfiles("render") || !key.isEmpty();
        if (required && !key.matches("[0-9a-f]{64}")) {
            throw new IllegalStateException("Configure FINCORE_PROXY_SECRET with 32 random bytes in lowercase hex");
        }
        proxyKey = required ? key.getBytes(java.nio.charset.StandardCharsets.US_ASCII) : null;
    }

    private boolean trusted(HttpServletRequest request) {
        String provided = request.getHeader("X-FinCore-Proxy");
        return provided != null && java.security.MessageDigest.isEqual(proxyKey,
            provided.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private record Window(long end,int count) {}
    private final Map<String,Window> clients=new HashMap<>();
    private long nextCleanup;
    private synchronized boolean permitted(String address,long now) {
        if(now>=nextCleanup) {
            clients.values().removeIf(w->w.end()<=now);
            nextCleanup=now+TimeUnit.MINUTES.toNanos(1);
        }
        Window w=clients.get(address);
        if(w==null && clients.size()>=10000) return false;
        if(w==null || now>=w.end()) w=new Window(now+TimeUnit.MINUTES.toNanos(1),0);
        if(w.count()>=20) return false;
        clients.put(address,new Window(w.end(),w.count()+1));
        return true;
    }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain) throws ServletException,IOException {
        String id=UUID.randomUUID().toString();
        res.setHeader("X-Correlation-ID",id);
        try(var ignored=MDC.putCloseable("correlationId",id)) {
            String client = req.getRemoteAddr();
            if (proxyKey != null) {
                boolean probe = req.getMethod().equals("GET")
                        && "/actuator/health/readiness".equals(req.getRequestURI());
                if (!probe && !trusted(req)) {
                    res.setHeader("Cache-Control", "no-store");
                    res.setStatus(403);
                    return;
                }
                String edgeAddress = req.getHeader("X-FinCore-Client");
                if (!probe && edgeAddress != null && edgeAddress.matches("[a-fA-F0-9:.]{2,45}")) {
                    client = edgeAddress;
                }
            }
            if(req.getMethod().equals("POST") && Set.of("/api/auth/register","/api/auth/login").contains(req.getRequestURI())
                && !permitted(client,System.nanoTime())) {
                res.setStatus(429); res.setHeader("Retry-After","60"); res.setContentType("application/json;charset=UTF-8");
                res.getWriter().print("{\"message\":\"Demasiados intentos. Espera un minuto.\"}"); return;
            }
            chain.doFilter(req,res);
        }
    }
}
