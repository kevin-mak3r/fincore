package pe.fincore.api;

import java.sql.SQLException;
import java.util.Map;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.slf4j.*;

@RestControllerAdvice
public class ApiErrors {
    private static final Logger LOG=LoggerFactory.getLogger(ApiErrors.class);
    private ResponseEntity<Map<String,String>> error(int status,String message) {
        return ResponseEntity.status(status).body(Map.of("message",message));
    }
    @ExceptionHandler(ResponseStatusException.class) ResponseEntity<?> status(ResponseStatusException e) {
        return error(e.getStatusCode().value(),e.getReason()==null?"Solicitud rechazada.":e.getReason());
    }
    @ExceptionHandler(BadCredentialsException.class) ResponseEntity<?> login() {return error(401,"Correo o contraseña incorrectos.");}
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,MissingRequestHeaderException.class,HandlerMethodValidationException.class,MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid() {return error(400,"Revisa los datos de la solicitud.");}
    @ExceptionHandler(DataAccessException.class) ResponseEntity<?> storage(DataAccessException e) {
        Throwable cause=e.getMostSpecificCause();
        if(cause instanceof SQLException sql) {
            String text=sql.getMessage();
            if("23505".equals(sql.getSQLState())) return error(409,"Conflicto con un registro existente.");
            if("P0001".equals(sql.getSQLState()) && text!=null) {
                if(text.contains("account_unavailable")) return error(404,"Cuenta no disponible.");
                if(text.contains("idempotency_conflict")) return error(409,"La clave ya se usó con otra operación.");
                if(text.contains("insufficient_funds")) return error(422,"Fondos insuficientes.");
                if(text.contains("transaction_limit")) return error(422,"El importe excede el límite por operación.");
                if(text.contains("invalid_transfer")) return error(400,"Revisa las cuentas y el importe.");
            }
        }
        LOG.error("Error de persistencia. Tipo {}",cause.getClass().getSimpleName());
        return error(500,"Error de persistencia.");
    }
}
