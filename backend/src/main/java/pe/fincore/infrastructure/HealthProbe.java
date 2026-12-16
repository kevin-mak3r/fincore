package pe.fincore.infrastructure;

import java.net.*;
import java.net.http.*;
import java.time.Duration;

/** Comprueba la disponibilidad desde la JVM sin depender de utilidades del sistema base. */
public class HealthProbe {
    public static void main(String[] args) throws Exception {
        var client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:8080/actuator/health/readiness"))
            .timeout(Duration.ofSeconds(3)).GET().build();
        int status=client.send(request,HttpResponse.BodyHandlers.discarding()).statusCode();
        if(status!=200) System.exit(1);
    }
}
