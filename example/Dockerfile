FROM rust:1.100-slim-bookworm AS build
RUN --mount=type=bind,target=/src \
    cd /src && CARGO_TARGET_DIR=/build cargo build --locked -j 2 && \
    cp /build/debug/taskbook /taskbook
FROM debian:bookworm-slim
COPY --from=build /taskbook /usr/local/bin/taskbook
USER 10001:10001
CMD ["taskbook"]
