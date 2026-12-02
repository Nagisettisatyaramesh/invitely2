# Invitely backend: the Go API with SQLite. The web app is a separate image.
FROM golang:1.27.4-alpine AS build
RUN apk add --no-cache gcc musl-dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=1 GOOS=linux go build -trimpath -ldflags="-s -w" -o /invitely-api ./cmd/openrsvp

FROM alpine:3.22
# A fixed user id (10001), so the optional Litestream container can run as the same user.
RUN apk add --no-cache ca-certificates tzdata && \
    addgroup -S -g 10001 invitely && adduser -S -u 10001 -G invitely invitely && \
    mkdir -p /data/uploads && chown -R invitely:invitely /data
COPY --from=build /invitely-api /usr/local/bin/invitely-api
USER invitely
ENV DB_DRIVER=sqlite DB_DSN=/data/invitely.db UPLOADS_DIR=/data/uploads PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1
ENTRYPOINT ["invitely-api"]
