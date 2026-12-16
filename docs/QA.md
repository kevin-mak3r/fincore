# Pruebas reproducibles de FinCore

Los saldos son ficticios. Usar un entorno local aislado. Las pruebas de API crean registros persistentes en la base de ensayo. No apuntar al entorno habitual de desarrollo si se quieren conservar sus datos intactos.

## React

En frontend, con Node.js 22.16 o 24 y el bloqueo del repositorio, ejecutar npm ci, npm run lint, npm run check:tests, npm run coverage y npm run build. Vitest usa jsdom y simula la API. El informe de V8 se abre desde frontend/coverage/index.html. npm run test:e2e usa un navegador real y la API en ejecución, con las variables descritas en SETUP.md.

## Java y PostgreSQL

Usar las instrucciones de SETUP.md para crear un entorno aislado. Maven verify requiere FINCORE_TEST_DB=true y una conexión a fincore_test. Consultar backend/target/site/jacoco/index.html. La cobertura de Java incluye pruebas unitarias y de integración, no las solicitudes de Newman ni Playwright.

## Colección Postman

Importar postman/FinCore.postman_collection.json y usar el Collection Runner en orden, una iteración, con cookies habilitadas y sin cookies anteriores. La variable baseUrl debe contener solo el origen HTTP local, sin barra final ni /api. El valor inicial es http://127.0.0.1:8184. Para ejecutar Newman desde la raíz de FinCore con el servidor iniciado:

    newman run postman/FinCore.postman_collection.json --env-var baseUrl=http://127.0.0.1:8184 --ignore-redirects

La colección genera usuario y contraseña en memoria, obtiene tokens CSRF y confirma el acceso después de cerrar y volver a abrir la sesión. Crea dos cuentas de ensayo, reintenta una transferencia con la misma clave y comprueba saldos, comprobante, historial, informe y extracto. No guardar cookies ni exportar los valores resueltos. Los registros se eliminan al retirar la base temporal. No ejecutar las solicitudes aisladas sin las variables de los pasos previos.

## Simulacro de recuperación

Usar PowerShell 7 y las utilidades de PostgreSQL 17. En un clúster local de ensayo, crear fincore_browser_test, iniciar la API contra esa base y completar la colección. Detener las escrituras antes de comparar. Configurar PGHOST=127.0.0.1, PGPORT, PGUSER y PGDATABASE=fincore_browser_test. Proporcionar la autenticación mediante el mecanismo local de PostgreSQL. El rol requiere permiso para crear bases en este clúster de pruebas.

    ./scripts/restore-test.ps1 -PgBin (Split-Path (Get-Command pg_dump).Source)

El script crea un archivo temporal en formato personalizado, restaura en una base nueva y compara conteos, huellas de filas ordenadas y valores de secuencias del esquema public. Ejecuta scripts/reconcile.sql y retira solo la base recién creada y su archivo temporal. Está diseñado para conjuntos sintéticos pequeños. No constituye un sistema de respaldo permanente, no incluye roles del clúster ni prueba recuperación a un punto en el tiempo.
