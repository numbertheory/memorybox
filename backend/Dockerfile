FROM golang:1.25-alpine AS builder

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/memorybox ./cmd/server

FROM alpine:3.21

RUN apk add --no-cache ca-certificates tzdata && \
    addgroup -S app && adduser -S app -G app && \
    mkdir -p /data/photos && chown -R app:app /data

USER app
WORKDIR /app
COPY --from=builder /out/memorybox /app/memorybox

ENV PORT=8080 \
    STORAGE_DIR=/data/photos \
    MAX_UPLOAD_MB=50

EXPOSE 8080
VOLUME ["/data/photos"]

ENTRYPOINT ["/app/memorybox"]
