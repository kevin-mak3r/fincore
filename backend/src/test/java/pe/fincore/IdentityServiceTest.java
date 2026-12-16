package pe.fincore;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
import pe.fincore.application.IdentityService;

class IdentityServiceTest {
    @Test void canonicalizesLogin() {
        assertEquals("user@example.test", IdentityService.normalize("  USER@Example.test  "));
    }
}
