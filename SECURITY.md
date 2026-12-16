# Seguridad de FinCore

FinCore simula operaciones con dinero ficticio. No introduzcas credenciales financieras ni datos personales reales.

## Comunicar un problema

Usa el canal privado de avisos de seguridad de GitHub si está habilitado. Si no está disponible, solicita al mantenedor un canal privado sin compartir detalles sensibles. Evita adjuntar sesiones, archivos de configuración, volcados, registros sin revisar o datos de terceros a incidencias públicas.

Incluye la versión o commit, el componente afectado, el comportamiento observado y el impacto esperado. Usa datos sintéticos y omite secretos. La rama mantenida es `main`.

## Operación

Usa credenciales distintas por entorno. Si una clave se divulga, revócala y rótala antes de limpiar el historial. Eliminar un archivo en un commit posterior no retira el contenido de commits previos. Revisa [la guía de la demo](docs/CLOUD-DEMO.md) para proteger el origen, la sesión y el transporte.
