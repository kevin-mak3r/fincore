# Componentes de terceros

FinCore no tiene asignada una licencia de distribución pública para el código propio. La licencia de Spring Boot heredada en algunos informes Maven corresponde a ese componente. No se debe inferir de ella una licencia para FinCore.

## Aplicación web

Desde frontend, ejecutar `npm ci` y `npm run build`. El paso [notices.mjs](../frontend/qa/notices.mjs) incluye los textos de licencia disponibles para las dependencias de producción y sus avisos en `dist/THIRD-PARTY-NOTICES.txt`. Conservar el archivo al publicar. Incluye la fuente Inter y los iconos Lucide. Si un paquete instalado carece de texto de licencia, revisar sus condiciones antes de distribuirlo y actualizar el generador.

## Herramientas y servidor

La raíz usa [herramientas de Neon](../package-lock.json) para desarrollo. El navegador usa su [propio archivo de bloqueo](../frontend/package-lock.json). El servidor se gestiona mediante el [POM](../backend/pom.xml). El inventario siguiente corresponde a los componentes resueltos por Trivy el 16 de diciembre de 2026. Se completaron ocho entradas con los POM locales o sus padres. Los identificadores múltiples se reproducen como referencias, sin elegir una licencia alternativa.

Antes de distribuir un JAR o una imagen de contenedor, revisar por separado el binario resultante, sus avisos y el sistema base. Este inventario no cubre el contenido completo de las imágenes.

| Dependencia Maven | Versión | Licencias declaradas |
| --- | --- | --- |
| ch.qos.logback:logback-classic | 1.6.6 | EPL-2.0, LGPL-2.1-only |
| ch.qos.logback:logback-core | 1.6.6 | EPL-2.0, LGPL-2.1-only |
| com.fasterxml:classmate | 1.8.0 | Apache-2.0 |
| com.fasterxml.jackson.core:jackson-annotations | 2.21 | Apache-2.0 |
| com.sun.istack:istack-commons-runtime | 4.1.2 | BSD-3-Clause |
| com.zaxxer:HikariCP | 7.1.0 | Apache-2.0 |
| commons-logging:commons-logging | 1.4.0 | Apache-2.0 |
| io.micrometer:micrometer-commons | 1.18.0 | Apache-2.0 |
| io.micrometer:micrometer-jakarta9 | 1.18.0 | Apache-2.0 |
| io.micrometer:micrometer-observation | 1.18.0 | Apache-2.0 |
| jakarta.activation:jakarta.activation-api | 2.1.4 | BSD-3-Clause |
| jakarta.annotation:jakarta.annotation-api | 3.0.0 | EPL-2.0, GPL-2.0-with-classpath-exception |
| jakarta.inject:jakarta.inject-api | 2.0.1 | Apache-2.0 |
| jakarta.persistence:jakarta.persistence-api | 3.2.0 | EPL-2.0, BSD-3-Clause |
| jakarta.transaction:jakarta.transaction-api | 2.0.1 | EPL-2.0, GPL-2.0-with-classpath-exception |
| jakarta.validation:jakarta.validation-api | 3.1.1 | Apache-2.0 |
| jakarta.xml.bind:jakarta.xml.bind-api | 4.0.5 | BSD-3-Clause |
| net.bytebuddy:byte-buddy | 1.18.17 | Apache-2.0 |
| org.antlr:antlr4-runtime | 4.13.2 | BSD-3-Clause |
| org.apache.logging.log4j:log4j-api | 2.26.1 | Apache-2.0 |
| org.apache.logging.log4j:log4j-to-slf4j | 2.26.1 | Apache-2.0 |
| org.apache.tomcat.embed:tomcat-embed-core | 11.0.27 | Apache-2.0 |
| org.apache.tomcat.embed:tomcat-embed-el | 11.0.27 | Apache-2.0 |
| org.apache.tomcat.embed:tomcat-embed-websocket | 11.0.27 | Apache-2.0 |
| org.aspectj:aspectjweaver | 1.9.27 | EPL-2.0 |
| org.eclipse.angus:angus-activation | 2.0.3 | BSD-3-Clause |
| org.flywaydb:flyway-database-postgresql | 12.11.0 | Apache-2.0 |
| org.glassfish.jaxb:jaxb-core | 4.0.9 | BSD-3-Clause |
| org.glassfish.jaxb:jaxb-runtime | 4.0.9 | BSD-3-Clause |
| org.glassfish.jaxb:txw2 | 4.0.9 | BSD-3-Clause |
| org.hibernate.models:hibernate-models | 1.1.2 | Apache-2.0 |
| org.hibernate.orm:hibernate-core | 7.4.15.Final | Apache-2.0 |
| org.hibernate.validator:hibernate-validator | 9.1.6.Final | Apache-2.0 |
| org.jboss.logging:jboss-logging | 3.6.3.Final | Apache-2.0 |
| org.jspecify:jspecify | 1.0.1 | Apache-2.0 |
| org.postgresql:postgresql | 42.7.15 | BSD-2-Clause |
| org.slf4j:jul-to-slf4j | 2.0.20 | MIT |
| org.slf4j:slf4j-api | 2.0.20 | MIT |
| org.springdoc:springdoc-openapi-starter-webmvc-ui | 3.3.0 | Apache-2.0 |
| org.springframework:spring-aop | 7.1.0 | Apache-2.0 |
| org.springframework:spring-aspects | 7.1.0 | Apache-2.0 |
| org.springframework:spring-beans | 7.1.0 | Apache-2.0 |
| org.springframework:spring-context | 7.1.0 | Apache-2.0 |
| org.springframework:spring-core | 7.1.0 | Apache-2.0 |
| org.springframework:spring-expression | 7.1.0 | Apache-2.0 |
| org.springframework:spring-jdbc | 7.1.0 | Apache-2.0 |
| org.springframework:spring-orm | 7.1.0 | Apache-2.0 |
| org.springframework:spring-tx | 7.1.0 | Apache-2.0 |
| org.springframework:spring-web | 7.1.0 | Apache-2.0 |
| org.springframework:spring-webmvc | 7.1.0 | Apache-2.0 |
| org.springframework.boot:spring-boot | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-actuator-autoconfigure | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-autoconfigure | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-data-commons | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-data-jpa | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-health | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-hibernate | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-http-converter | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-jackson | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-jdbc | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-jpa | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-persistence | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-security | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-servlet | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-sql | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-actuator | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-data-jpa | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-flyway | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-jackson | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-jdbc | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-logging | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-micrometer-metrics | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-security | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-tomcat | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-tomcat-runtime | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-validation | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-starter-webmvc | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-tomcat | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-transaction | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-validation | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-web-server | 4.2.0 | Apache-2.0 |
| org.springframework.boot:spring-boot-webmvc | 4.2.0 | Apache-2.0 |
| org.springframework.data:spring-data-commons | 4.2.0 | Apache-2.0 |
| org.springframework.data:spring-data-jpa | 4.2.0 | Apache-2.0 |
| org.springframework.security:spring-security-config | 7.2.0 | Apache-2.0 |
| org.springframework.security:spring-security-core | 7.2.0 | Apache-2.0 |
| org.springframework.security:spring-security-crypto | 7.2.0 | Apache-2.0 |
| org.springframework.security:spring-security-web | 7.2.0 | Apache-2.0 |
| org.yaml:snakeyaml | 2.7 | Apache-2.0 |
| tools.jackson.core:jackson-core | 3.1.8 | Apache-2.0 |
| tools.jackson.core:jackson-databind | 3.1.8 | Apache-2.0 |
