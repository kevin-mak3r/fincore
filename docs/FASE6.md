# FinCore · Fase 6 · 16 de diciembre de 2026

## Migración local

Se copió fincore_pgdata detenido y montado en lectura. Desde la copia se exportó fincore_db y se restauró en una única transacción en fincore_pgdata_alpine17. El origen permanece intacto. El comando habitual docker compose up --build usa el destino. Evitar down -v en el proyecto habitual. No iniciar los contenedores antiguos con docker start si se desea usar el destino.

Coincidieron 16 resultados de conteos, huellas de filas y estados de secuencias públicas. Ambos libros conciliaron 7 cuentas, 7 transferencias y 26 partidas. Se verificó el acceso TCP de fincore_app y 4 migraciones correctas en el destino. No se mezclaron los datos sintéticos. Para volver al estado anterior, detener la aplicación y utilizar la configuración original con su imagen y volumen originales tras respaldar los cambios posteriores. Los dos volúmenes no se sincronizan.

## Carga

En un laboratorio Docker independiente, cinco sesiones alternaron perfil, cuentas e historial con una pausa de 100 ms por ronda durante 180,14 segundos. Hubo 6 633 solicitudes por ruta. De 19 899 respuestas, 0 errores, p50 de 8,3 ms, p95 de 18,4 ms y p99 de 31,8 ms. Media de 110,5 solicitudes/s. El umbral p95 fue 500 ms. La pausa impide una comparación directa con la fase 5. No mide saturación ni escritura sostenida.

Para repetir, usar una instancia local desechable. En frontend configurar FINCORE_WEB_URL con su origen HTTP local y FINCORE_LOAD_SECONDS=180 antes de ejecutar npm run test:performance. Se crean usuarios y cuentas de prueba.

## Accesibilidad

Edge completó las 8 pruebas, incluidas navegación por teclado y comprobaciones con axe en 17 estados de escritorio y móvil emulado. Sin infracciones automáticas. Se revisaron los casos inconclusos por selector. El nombre accesible del enlace de perfil comienza con la inicial visible y se comprobó con Playwright. La revisión de colores del CSS estimó relaciones de 6,3 a 1 en tarjetas y 6,1 a 1 en portada, considerando el patrón superpuesto sobre el fondo más oscuro. Los ejes del gráfico sobre el panel dan 5,9 a 1 y los enlaces 12,9 a 1. Son estimaciones de estilos, no mediciones píxel a píxel. Falta una prueba humana con lector de pantalla. No se certifica conformidad WCAG.

## Seguridad e integración continua

OSV revisó 98 bibliotecas Java sin avisos. npm audit y Gitleaks sobre el historial no detectaron alertas. Trivy con la base local de la fase 5 detectó en Ubuntu del backend 89 alertas medias y 12 bajas sin versión corregida indicada. Ninguna alta o crítica en los paquetes de sistema de las tres imágenes. Repetir con base actualizada antes de desplegar.

El flujo CI usa secretos aleatorios efímeros, PostgreSQL aislado, npm audit, Chromium, pruebas de navegador, carga de lectura de 60 segundos y conciliación. Se validó con actionlint y ShellCheck. No se ejecutó en GitHub ni se activaron despliegues. Los resultados locales de navegador corresponden a Edge.
