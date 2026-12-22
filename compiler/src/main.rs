use serde_json::{json, Value};
use std::fs;
use std::io::{self, Read};
use std::path::Path;
use std::process::Command;
use tiny_http::{Header, Response, Server};

const DEPS: &str = "/opt/book/target/debug/deps";

fn library(name: &str) -> io::Result<String> {
    let prefix = format!("lib{name}-");
    for file in fs::read_dir(DEPS)? {
        let path = file?.path();
        if path.file_name().unwrap().to_string_lossy().starts_with(&prefix)
            && path.extension().is_some_and(|ext| ext == "rlib") {
            return Ok(format!("{name}={}", path.display()));
        }
    }
    Err(io::Error::other(format!("Missing {name}")))
}

fn invoke(dir: &Path, seconds: &str, args: &[String]) -> io::Result<Value> {
    // Program text is only read from main.rs, never evaluated by a shell.
    let result = Command::new("sh")
        .current_dir(dir)
        .env_clear()
        .env("PATH", "/usr/local/cargo/bin:/usr/bin:/bin")
        .env("RUSTUP_HOME", "/usr/local/rustup")
        .env("CARGO_HOME", "/usr/local/cargo")
        .env("HOME", "/tmp")
        .env("TOKIO_WORKER_THREADS", "2")
        .env("CARGO_PKG_NAME", "playground")
        .args(["-c", r#"ulimit -f 65536; exec timeout -k 1 "$@""#, "runner", seconds])
        .args(args)
        .stdout(fs::File::create(dir.join("out"))?)
        .stderr(fs::File::create(dir.join("err"))?)
        .stdin(std::process::Stdio::null())
        .status()?;
    let read = |file| -> io::Result<String> {
        let mut bytes = vec![];
        fs::File::open(dir.join(file))?.take(65536).read_to_end(&mut bytes)?;
        Ok(String::from_utf8_lossy(&bytes).into_owned())
    };
    let mut err = read("err")?;
    if !result.success() {
        err.push_str(&format!("\nПроцесс завершён ({result}). Лимит времени — {seconds} с."));
    }
    Ok(json!({"success":result.success(),"stdout":read("out")?,"stderr":err}))
}

fn execute(dir: &Path, code: &str) -> io::Result<Value> {
    fs::create_dir(dir)?;
    fs::write(dir.join("main.rs"), code)?;
    let mut args = vec!["rustc", "--edition=2024", "-L", "dependency=/opt/book/target/debug/deps",
                        "-C", "strip=debuginfo", "main.rs", "-o", "program"]
        .into_iter().map(String::from).collect::<Vec<_>>();
    for name in ["serde", "serde_json", "tokio", "rusqlite"] {
        args.extend(["--extern".to_owned(), library(name)?]);
    }
    let build = invoke(dir, "20", &args)?;
    if build["success"] != true { return Ok(build); }
    let mut result = invoke(dir, "5", &["./program".into()])?;
    result["stderr"] = json!(format!("{}{}", build["stderr"].as_str().unwrap(),result["stderr"].as_str().unwrap()));
    Ok(result)
}

fn main() {
    let server = Server::http("0.0.0.0:9000").unwrap();
    for (n, mut req) in server.incoming_requests().enumerate() {
        if req.url() != "/execute" || req.method() != &tiny_http::Method::Post {
            let _ = req.respond(Response::empty(404));
            continue;
        }
        let dir = std::env::temp_dir().join(format!("book-{n}"));
        let input = serde_json::from_reader::<_, Value>(req.as_reader().take(65537));
        let result = match input.as_ref().ok().and_then(|v| v["code"].as_str()) {
            Some(code) => execute(&dir, code).unwrap_or_else(|e| json!({"success":false,"stderr":e.to_string()})),
            None => json!({"success":false,"stderr":"Нет исходного кода"}),
        };
        let _ = fs::remove_dir_all(dir);
        let _ = req.respond(Response::from_string(result.to_string())
            .with_header(Header::from_bytes("Content-Type","application/json; charset=utf-8").unwrap()));
    }
}
