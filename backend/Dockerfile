FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp -DskipTests package
FROM eclipse-temurin:21-jre
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get -y upgrade && apt-get clean && rm -rf /var/lib/apt/lists/*
# FinCore launches Java directly and does not need the Ubuntu Pebble supervisor.
RUN rm -f /usr/bin/pebble
WORKDIR /app
COPY --from=build /build/target/fincore-api-1.0.0.jar app.jar
COPY --from=build /build/target/classes/pe/fincore/infrastructure/HealthProbe.class /app/probe/pe/fincore/infrastructure/HealthProbe.class
USER 10001:10001
HEALTHCHECK --interval=20s --timeout=6s --start-period=50s --retries=3 CMD ["java","-cp","/app/probe","pe.fincore.infrastructure.HealthProbe"]
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
