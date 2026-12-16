package pe.fincore.infrastructure;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.*;
import pe.fincore.application.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class LocalPoliciesTest {
    @ParameterizedTest
    @ValueSource(strings={" ", "short", "界界界界界界界界界界界界界界界界界界界界界界界界界"})
    void invalidDemoConfigurationCannotCreateProfiles(String value) {
        var env = new MockEnvironment().withProperty("FINCORE_DEMO_PASSWORD", value);
        var identities = mock(IdentityService.class);
        var seed = new DemoSeeder(env, identities, mock(BankingService.class),
                mock(UserRepository.class), mock(JdbcTemplate.class));
        assertThatThrownBy(() -> seed.run(null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(identities);
    }

    @Test void absentDemoConfigurationDoesNothing() {
        var db = mock(JdbcTemplate.class);
        var seed = new DemoSeeder(new MockEnvironment(), mock(IdentityService.class),
                mock(BankingService.class), mock(UserRepository.class), db);
        seed.run(null);
        verifyNoInteractions(db);
    }

    @Test void loginBudgetReturnsRetryAdviceWithoutCallingHandler() throws Exception {
        var filter = new RequestFilter();
        for (int i=0; i<=20; i++) {
            var chain = new MockFilterChain();
            var response = new MockHttpServletResponse();
            filter.doFilter(new MockHttpServletRequest("POST","/api/auth/login"),response,chain);
            assertThat(response.getHeader("X-Correlation-ID")).isNotBlank();
            if (i<20) assertThat(chain.getRequest()).isNotNull();
            else {
                assertThat(chain.getRequest()).isNull();
                assertThat(response.getStatus()).isEqualTo(429);
                assertThat(response.getHeader("Retry-After")).isEqualTo("60");
            }
        }
    }
}
