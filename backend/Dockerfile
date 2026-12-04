# Production image for the Go API (Cloud Run or any container host).
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /api .

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /api /app/api
COPY catalog.json /app/catalog.json
ENV APP_ENV=production PORT=8080
EXPOSE 8080
ENTRYPOINT ["/app/api"]
