FROM postgres:17-alpine3.24@sha256:4d7624c35de186e00bff1f2f8af971310fb6f9e4e2ca2bdc370c33012839cf22
RUN apk upgrade --no-cache
# PostgreSQL invokes gosu only to switch to the postgres user.
# Use Alpine's maintained su-exec instead of the bundled Go executable.
RUN apk add --no-cache su-exec && sed -i 's/exec gosu postgres /exec su-exec postgres /g' /usr/local/bin/docker-entrypoint.sh /usr/local/bin/docker-ensure-initdb.sh && rm /usr/local/bin/gosu && su-exec postgres id -u
