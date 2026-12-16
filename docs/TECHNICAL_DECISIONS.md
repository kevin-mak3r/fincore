# Decisiones técnicas
- **Una aplicación Spring y una base.** Todas las escrituras de una transferencia se confirman en un solo recurso transaccional. Los tests pueden forzar rollback y comprobar ambos saldos.
- **Ledger firmado.** El signo representa el efecto sobre el saldo de cada cuenta de la simulación. Toda apertura tiene una contrapartida patrimonial explícita. La conciliación consiste en sumar partidas por cuenta.
- **Bloqueos pesimistas.** La función bloquea por identificador estable para mantener el orden cuando hay transferencias en direcciones opuestas; una clave de reintento serializa llamadas equivalentes.
- **Sesión con cookie.** Simplifica el cierre y la invalidación local. Compartir Nginx como origen evita configurar permisos CORS amplios. Para múltiples réplicas hay que decidir cómo compartir sesión y límites de intentos.
- **Entorno separado.** Compose usa un volumen fincore, una cuenta de acceso propia y puertos de loopback. El clúster nativo temporal de ensayos permite comprobar la contabilidad independientemente del ciclo de compilación de contenedores.
- **Infraestructura diferida.** El directorio infra/terraform describe el entorno futuro. La revisión de permisos, gastos y requisitos operativos precede a cualquier despliegue.
## Condiciones para exposición pública
El usuario de aplicación de Compose también ejecuta Flyway y es propietario de sus objetos. Para un despliegue público, separar roles de migración y ejecución y conceder al segundo permisos por operación. El limitador local agrupa solicitudes por dirección del par TCP. Detrás del proxy local los navegadores comparten ese cupo. Para el entorno AWS, definir limitación por identidad/origen en un proxy de confianza. Los conteos por origen y las sesiones están en memoria.
