# API del simulador
La aplicación web consume /api en el mismo origen. Consulta api/IdentityController.java y api/BankingController.java bajo backend/src/main/java/pe/fincore para los contratos ejecutables.

| Método | Ruta | Resultado |
|---|---|---|
| GET | /api/auth/csrf | Cabecera y token para la sesión |
| POST | /api/auth/register, /api/auth/login, /api/auth/logout | Alta, sesión y cierre |
| GET, PATCH | /api/me | Perfil autenticado |
| GET, POST | /api/accounts | Listar cuentas propias o abrir cuenta PEN |
| GET | /api/accounts/{id} | Cuenta y saldo |
| POST | /api/transfers | Transferencia confirmada |
| GET | /api/transfers/{id} | Comprobante de un titular |
| GET | /api/accounts/{id}/movements | Búsqueda q, page desde 0, size hasta 100 |
| GET | /api/accounts/{id}/statement | Descargar extracto CSV |
| GET | /api/admin/audit, /api/admin/security | Consulta administrativa |

Para una transferencia, conserva la cookie de sesión, solicita el token CSRF de esa sesión e incluye su cabecera y una cabecera Idempotency-Key con UUID. El cliente de referencia está en frontend/src/api.ts. El cuerpo sigue esta estructura:

```json
{"sourceId":"<UUID origen>","destinationId":"<UUID destino>","amount":"25.50"}
```

Conserva la clave al reintentar una operación cuya respuesta se perdió. Una transferencia diferente necesita otra clave. El campo amount de la respuesta es texto decimal.
## Reporte y contrato OpenAPI
GET /api/accounts/{id}/report?from=2026-12-01&to=2026-12-08 calcula ingresos, egresos y sus conteos durante las fechas UTC inclusivas de una cuenta propia. El contrato OpenAPI está desactivado por defecto. Para consultarlo en desarrollo, inicia el backend con FINCORE_OPENAPI=true y accede a GET /api/openapi con una sesión autenticada. En Compose, pasa esa variable al servicio backend mediante una configuración local. Swagger UI permanece desactivada.
