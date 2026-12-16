package pe.fincore.api;

import java.sql.SQLException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.assertThat;

class ApiErrorsTest {
    private final ApiErrors advice = new ApiErrors();

    @ParameterizedTest
    @CsvSource({
        "23505,duplicate,409", "P0001,account_unavailable,404",
        "P0001,idempotency_conflict,409", "P0001,insufficient_funds,422",
        "P0001,transaction_limit,422", "P0001,invalid_transfer,400",
        "P0001,unknown,500", "P0001,,500", "08001,connection,500"
    })
    void mapsDatabaseErrorsWithoutLeakingDetails(String state, String code, int status) {
        var cause = new SQLException(code == null ? null : code + " internal-detail", state);
        var result = advice.storage(new DataAccessResourceFailureException("internal-detail", cause));
        assertThat(result.getStatusCode().value()).isEqualTo(status);
        assertThat(result.getBody().toString()).contains("message").doesNotContain("internal-detail");
    }

    @Test void unknownStorageFailureUsesGenericMessage() {
        var result = advice.storage(new DataAccessResourceFailureException("private-detail"));
        assertThat(result.getStatusCode().value()).isEqualTo(500);
        assertThat(result.getBody().toString()).doesNotContain("private-detail");
    }

    @Test void preservesStatusWithoutReason() {
        var result = advice.status(new ResponseStatusException(HttpStatus.CONFLICT));
        assertThat(result.getStatusCode().value()).isEqualTo(409);
        assertThat(result.getBody().toString()).contains("Solicitud rechazada");
    }
}
