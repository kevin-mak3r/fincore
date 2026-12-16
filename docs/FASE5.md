# FinCore · Validación local del 16 de diciembre de 2026

## Seguridad y datos

Spring Boot pasó de 3.5.16 a 4.2.0. Se adaptaron MVC, Jackson, Flyway y las pruebas de integración. OSV no comunicó avisos para las 98 bibliotecas consultadas del JAR. npm audit terminó sin alertas.

PostgreSQL 17.12 usa una imagen base fijada por digest con Alpine 3.24 y actualizaciones de paquetes durante la construcción. Trivy revisó los paquetes del sistema operativo de las imágenes locales. PostgreSQL y frontend quedaron sin detecciones. Ubuntu 26.04 del backend conserva 89 alertas medias y 12 bajas sin versión corregida indicada. Repetir el análisis al reconstruir y antes de desplegar. Los resultados corresponden a las imágenes examinadas.

**Datos locales**. Compose inicializa fincore_pgdata_alpine17 por separado. Se conservó fincore_pgdata sin migrarlo. Antes de trasladar datos existentes, respaldar la instancia anterior con pg_dump, restaurar en un destino vacío independiente y comparar los registros y la conciliación. Conservar el original y evitar docker compose down -v sobre el proyecto habitual.

En el laboratorio se restauró un respaldo de prueba con pg_restore. Coincidieron las 16 comprobaciones de datos y secuencias. La conciliación validó 17 cuentas, 11 transferencias y 54 apuntes.

## Rendimiento de lectura en Docker local

Cada sesión simulada preparó sus propios datos y realizó 30 rondas de consultas de perfil, cuentas e historial. Se excluyó la preparación de usuarios y transferencias. El umbral local elegido fue p95 de 500 ms.

| Sesiones | Lecturas | Errores | p50 ms | p95 ms | p99 ms | Solicitudes/s |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 90 | 0 | 8,0 | 15,2 | 18,2 | 115,5 |
| 5 | 450 | 0 | 14,8 | 26,1 | 41,7 | 316,1 |

Es una prueba breve. Quedan fuera la carga sostenida, la capacidad máxima, la latencia de escritura y el rendimiento en producción.

## Accesibilidad y regresión

Pasaron 8 pruebas en Edge con Playwright, entre ellas 2 de accesibilidad en escritorio y móvil emulado. Se ajustaron el foco y cierre del menú, el contraste y el nombre del avatar. axe-core examinó 17 estados sin infracciones automáticas. Requieren revisión humana el contraste en 8 estados y la coincidencia entre etiqueta y nombre accesible en 12. Revisar los fondos degradados, comprobar el avatar y recorrer las vistas con lector de pantalla antes de afirmar conformidad WCAG.

Pasaron 25 pruebas Java, 31 de React (94,19 % de líneas), 44 aserciones de Newman en 25 solicitudes y 3 pruebas simuladas de Terraform. También se comprobaron la compilación, el análisis estático y la conciliación.

## Repetición

Usar una instancia desechable ya iniciada con Edge instalado. Las pruebas crean usuarios, cuentas y movimientos simulados. Desde frontend, ajustar el puerto al laboratorio y ejecutar en PowerShell.

~~~powershell
npm ci
$env:FINCORE_WEB_URL = "http://127.0.0.1:18793"
npm run test:a11y
npm run test:performance
~~~
