# Leer el backend desde una petición
La raíz del paquete es backend/src/main/java/pe/fincore/.

1. **Entrada.** En api/BankingController.java localiza send. Spring transforma el JSON en el DTO Send y valida @DecimalMin y @Digits antes de llamar al servicio. Principal aporta la identidad autenticada.
2. **Inyección.** El constructor BankingController(BankingService bank) declara qué necesita el controlador. El contenedor de Spring le entrega el servicio. Sigue el mismo patrón hasta JdbcTemplate.
3. **Límite transaccional.** Busca la anotación @Transactional en application/BankingService.java. El método de escritura llama a la función SQL y lee el comprobante en la misma transacción. Si la función lanza una excepción, Spring revierte los cambios.
4. **Persistencia.** Abre domain/BankUser.java e infrastructure/UserRepository.java. JPA define cómo se representa la entidad y Hibernate ejecuta su persistencia. Compara ese acceso con el SQL explícito de BankingService para el ledger.
5. **Seguridad.** En infrastructure/SecurityConfiguration.java identifica los endpoints públicos y protegidos. En api/IdentityController.java sigue el flujo CSRF antes de iniciar sesión. En BankingService.account observa el JOIN que comprueba titularidad.
6. **Ejercicio.** Abre dos cuentas, transfiere S/ 0.01 y localiza las dos partidas en la consulta de docs/DATABASE.md. Revisa cómo cambia la respuesta cuando reutilizas una misma clave de idempotencia con otro importe.