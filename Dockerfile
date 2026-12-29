FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY src/ ./src/
COPY public/ ./public/
RUN npm run build

FROM rust:1.97-bookworm AS server
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src/main.rs src/main.rs
COPY data/temuco.json data/temuco.json
RUN cargo build --release --locked

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=server /app/target/release/panoramas ./panoramas
COPY --from=web /app/dist ./dist
COPY data/temuco.json ./data/temuco.json
ENV DB_PATH=/data/temuco.sqlite
CMD ["./panoramas"]
