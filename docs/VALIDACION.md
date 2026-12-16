# FinCore · Validación de la demo

Prueba local del 16 de diciembre de 2026. Sin conexión a bases en la nube ni publicación. Se usaron fondos ficticios y contenedores temporales. Las cifras son mediciones de un ensayo, no una predicción del servicio real.

## Configuración

El perfil Spring `render` y las opciones de la JVM en `infra/cloud/render.yaml` se ensayaron con Java 21, 512 000 000 bytes, sin intercambio adicional y 0,1 CPU. La cifra de referencia procede de los [planes de Render](https://render.com/docs/compute-plans). El proceso Java ejecutó el JAR recién compilado en la imagen local. Se utilizó PostgreSQL local con cuatro conexiones máximas en el pool.

La fase anterior usó HTTP local con Nginx. Esta prueba añadió un extremo HTTPS de bucle local con un certificado de ensayo, la función Pages ejecutada en Node y reenvío exclusivamente a la API local. Se mantuvieron las cookies seguras. La preparación tuvo un máximo de 60 segundos por POST en lugar del límite predeterminado de 10. El p95 objetivo de 500 ms para la carga se conservó. Las peticiones de preparación no se incluyen en los percentiles de lectura. El consumo medido incluye el contenedor de la API, no la base, el navegador ni el proxy.

## Arranque y lecturas

| Medición | Referencia | Perfil ajustado |
| --- | ---: | ---: |
| Arranque informado por Spring | 236,6 s | 140,3 s |
| Memoria previa a la carga | 266,1 MB | 218,7 MB |
| Pico acumulado hasta terminar lecturas | 348,4 MB | 291,8 MB |
| Lecturas completadas | 1 284 | 3 636 |
| Errores de lectura | 0 | 0 |
| Mediana | 298,2 ms | 89,9 ms |
| p95 | 699,7 ms | 249,9 ms |
| p99 | 1 003,1 ms | 402,0 ms |
| Peticiones por segundo | 14,1 | 40,3 |

Cinco sesiones leyeron perfil, cuentas e historial durante 90 segundos con pausas de 100 ms entre rondas. El primer registro tardó 22,6 segundos. Los otros cuatro tardaron entre 6,3 y 8,6 segundos. No se redujo el coste de BCrypt. Un inicio en frío sigue siendo lento. Los resultados no incluyen latencia hacia Neon ni colas de infraestructura externa.

## Escrituras

Se midió cada transferencia de un céntimo junto con la petición CSRF. Las sesiones usaron pares de cuentas independientes, alternaron el sentido y esperaron 100 ms entre operaciones. El criterio se fijó antes de la prueba en p95 de 500 ms.

| Sesiones | Duración | Transferencias | Errores | p95 | p99 | Resultado |
| --- | --- | --- | --- | --- | --- | --- |
| 12 | 120 s | 3 060 | 0 | 792,5 ms | 1 141,5 ms | Supera el umbral |
| 5 | 60 s | 1 343 | 0 | 301,8 ms | 902,9 ms | Cumple |

La segunda muestra se tomó con la JVM ya caliente. La conciliación final comprobó 45 cuentas, 4 425 transferencias (incluidas 22 de preparación) y 8 938 partidas. El pico acumulado de memoria alcanzó 296,1 MB sin reinicios ni cierres por falta de memoria. Los resultados respaldan una demo pequeña. No establecen capacidad máxima ni garantizan un tiempo de respuesta en producción.

## Controles y límites

- Maven verificó 28 pruebas con PostgreSQL. Las cuatro pruebas de la función Pages simularon respuestas del proveedor. La API real del laboratorio devolvió HTTP 403 al solicitar una ruta de sesión sin la identidad del proxy y la comprobación de disponibilidad quedó operativa.
- La autenticación del origen complementa las comprobaciones de sesión, CSRF, roles y titularidad. El límite de autenticación es local al proceso. No sustituye un límite coordinado entre instancias.
- El arranque más rápido no garantiza menor latencia en cualquier carga. Medir otra vez con los servicios reales antes de anunciar un nivel de servicio. La evaluación local no autoriza ni requiere desplegar.
- Las instrucciones habituales de pruebas están en [QA](QA.md). La [configuración de nube](CLOUD-DEMO.md) requiere secretos externos. La prueba estándar de Compose usa el perfil de desarrollo y no reproduce por sí sola los límites de este ensayo.
