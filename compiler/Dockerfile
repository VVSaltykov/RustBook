FROM rust:1.100-slim-bookworm
RUN --mount=type=bind,target=/src \
    mkdir -p /opt/book && cd /opt/book && \
    cp -R /src/Cargo.toml /src/Cargo.lock /src/src . && \
    cargo build --locked -j 2 && \
    chmod -R a+rX /opt/book/target
USER 10001:10001
ENV HOME=/tmp
CMD ["/opt/book/target/debug/rustbook"]
