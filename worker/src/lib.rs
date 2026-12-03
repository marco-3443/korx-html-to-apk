use std::cell::RefCell;
use std::collections::HashMap;
use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use worker::*;
use zeroize::{Zeroize, Zeroizing};

thread_local! {
    static RATE_LIMITER: RefCell<HashMap<String, Vec<u64>>> = RefCell::new(HashMap::new());
}

#[derive(Deserialize)]
struct DispatchBody {
    inputs: HashMap<String, String>,
}

#[derive(Deserialize)]
struct WorkflowRunsResponse {
    workflow_runs: Option<Vec<WorkflowRun>>,
}

#[derive(Deserialize)]
struct WorkflowRun {
    id: u64,
    html_url: String,
    status: String,
    conclusion: Option<String>,
    created_at: String,
}

#[derive(Deserialize, Serialize)]
struct ArtifactsResponse {
    artifacts: Option<Vec<ArtifactItem>>,
}

#[derive(Deserialize, Serialize)]
struct ArtifactItem {
    id: u64,
    name: String,
    size_in_bytes: u64,
}

fn cors_origin(req: &Request, env: &Env) -> Option<String> {
    let origin = req.headers().get("Origin").ok().flatten()?;
    let allowed = env
        .var("ALLOWED_ORIGINS")
        .map(|v| v.to_string())
        .unwrap_or_else(|_| "https://marco-3443.github.io,http://localhost:5173".to_string());

    for item in allowed.split(',').map(|s| s.trim()) {
        if !item.is_empty() && item == origin {
            return Some(origin);
        }
    }
    None
}

fn with_cors(mut resp: Response, req: &Request, env: &Env) -> Result<Response> {
    let headers = resp.headers_mut();
    if let Some(origin) = cors_origin(req, env) {
        headers.set("Access-Control-Allow-Origin", &origin)?;
        headers.set("Vary", "Origin")?;
    }
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")?;
    headers.set("Access-Control-Allow-Headers", "Content-Type")?;
    headers.set("Access-Control-Max-Age", "86400")?;
    headers.set("X-Content-Type-Options", "nosniff")?;
    headers.set("X-Frame-Options", "DENY")?;
    Ok(resp)
}

fn json_resp<T: Serialize>(data: &T, status: u16, req: &Request, env: &Env) -> Result<Response> {
    let resp = Response::from_json(data)?.with_status(status);
    with_cors(resp, req, env)
}

fn err_resp(msg: &str, status: u16, req: &Request, env: &Env) -> Result<Response> {
    json_resp(&serde_json::json!({ "error": msg }), status, req, env)
}

fn check_rate_limit(req: &Request, env: &Env) -> bool {
    let ip = req
        .headers()
        .get("CF-Connecting-IP")
        .ok()
        .flatten()
        .unwrap_or_else(|| "unknown".to_string());

    let max_req: usize = env
        .var("RATE_LIMIT_MAX")
        .ok()
        .and_then(|v| v.to_string().parse().ok())
        .unwrap_or(10);
    let window_ms: u64 = env
        .var("RATE_LIMIT_WINDOW_MS")
        .ok()
        .and_then(|v| v.to_string().parse().ok())
        .unwrap_or(60_000);

    let now = Date::now().as_millis();
    RATE_LIMITER.with(|cell| {
        let mut map = cell.borrow_mut();
        let entries = map.entry(ip).or_default();
        entries.retain(|&ts| now.saturating_sub(ts) < window_ms);
        if entries.len() >= max_req {
            false
        } else {
            entries.push(now);
            true
        }
    })
}

fn sanitize_and_validate_inputs(
    raw: &HashMap<String, String>,
) -> std::result::Result<HashMap<String, String>, String> {
    let pkg_re = Regex::new(r"^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$").unwrap();
    let ver_re = Regex::new(r"^[0-9A-Za-z._-]{1,32}$").unwrap();
    let url_re = Regex::new(r#"^https?://[^\s"'`<>|;&$]{1,1024}$"#).unwrap();
    let job_re = Regex::new(r"^[a-zA-Z0-9_-]{4,48}$").unwrap();
    let alias_re = Regex::new(r"^[a-zA-Z0-9_.-]{1,64}$").unwrap();

    let app_name_raw = raw.get("app_name").map(|s| s.as_str()).unwrap_or("");
    let app_name: String = app_name_raw
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '`' | '$' | ';' | '|' | '&' | '<' | '>' | '"' | '\'' | '\\'))
        .collect::<String>()
        .trim()
        .to_string();
    if app_name.is_empty() || app_name.len() > 64 {
        return Err("اسم التطبيق غير صالح.".into());
    }

    let package_name = raw.get("package_name").map(|s| s.trim()).unwrap_or("");
    if package_name.len() > 120 || !pkg_re.is_match(package_name) {
        return Err("صيغة Package Name غير صالحة.".into());
    }

    let version_name = raw.get("version_name").map(|s| s.trim()).unwrap_or("1.0.0");
    if !ver_re.is_match(version_name) {
        return Err("صيغة Version Name غير صالحة.".into());
    }

    let version_code: u32 = raw
        .get("version_code")
        .and_then(|s| s.trim().parse().ok())
        .filter(|&n| n >= 1)
        .ok_or_else(|| "Version Code غير صالح.".to_string())?;

    let source_type = raw.get("source_type").map(|s| s.trim()).unwrap_or("url");
    if !matches!(source_type, "url" | "zip_url" | "zip_base64" | "html_base64") {
        return Err("نوع المصدر غير مدعوم.".into());
    }

    let source_url = raw.get("source_url").map(|s| s.trim()).unwrap_or("");
    if matches!(source_type, "url" | "zip_url") && !url_re.is_match(source_url) {
        return Err("الرابط غير صالح أو يحتوي على أحرف ممنوعة.".into());
    }

    let build_target = raw.get("build_target").map(|s| s.trim()).unwrap_or("apk");
    if !matches!(build_target, "apk" | "aab" | "both") {
        return Err("صيغة التصدير غير صالحة.".into());
    }

    let signing_mode = raw.get("signing_mode").map(|s| s.trim()).unwrap_or("generate");
    if !matches!(signing_mode, "generate" | "base64" | "none") {
        return Err("طريقة التوقيع غير صالحة.".into());
    }

    let job_id = raw.get("job_id").map(|s| s.trim()).unwrap_or("korx-job");
    if !job_re.is_match(job_id) {
        return Err("معرف الطلب غير صالح.".into());
    }

    let key_alias = raw.get("key_alias").map(|s| s.trim()).unwrap_or("korx_key");
    if signing_mode != "none" && !alias_re.is_match(key_alias) {
        return Err("Key Alias يحتوي على أحرف غير مسموح بها.".into());
    }

    let mut clean = HashMap::new();
    clean.insert("job_id".into(), job_id.to_string());
    clean.insert("app_name".into(), app_name);
    clean.insert("package_name".into(), package_name.to_string());
    clean.insert("version_name".into(), version_name.to_string());
    clean.insert("version_code".into(), version_code.to_string());
    clean.insert("source_type".into(), source_type.to_string());
    clean.insert("source_url".into(), source_url.to_string());
    clean.insert(
        "source_payload".into(),
        raw.get("source_payload").cloned().unwrap_or_default(),
    );
    clean.insert(
        "icon_base64".into(),
        raw.get("icon_base64").cloned().unwrap_or_default(),
    );
    clean.insert(
        "webview_options".into(),
        raw.get("webview_options").cloned().unwrap_or_else(|| "{}".into()),
    );
    clean.insert("build_target".into(), build_target.to_string());
    clean.insert("signing_mode".into(), signing_mode.to_string());
    clean.insert("key_alias".into(), key_alias.to_string());
    Ok(clean)
}

/// تشفير البيانات الحساسة (Keystore / كلمات المرور) في الذاكرة بـ AES-256-GCM ومسحها عبر Zeroize بعد الاستخدام
fn seal_and_unwrap_ephemeral<F, R>(sensitive_json: String, use_fn: F) -> std::result::Result<R, String>
where
    F: FnOnce(&str) -> R,
{
    let mut key_bytes = Zeroizing::new([0u8; 32]);
    getrandom::getrandom(&mut *key_bytes).map_err(|_| "RNG failure".to_string())?;
    let mut nonce_bytes = [0u8; 12];
    getrandom::getrandom(&mut nonce_bytes).map_err(|_| "RNG failure".to_string())?;

    let cipher = Aes256Gcm::new_from_slice(&*key_bytes).map_err(|_| "Cipher init failed".to_string())?;
    let nonce = Nonce::from_slice(&nonce_bytes);

    let mut plain_buf = Zeroizing::new(sensitive_json.into_bytes());
    let ciphertext = cipher
        .encrypt(nonce, plain_buf.as_ref())
        .map_err(|_| "Encryption failed".to_string())?;
    plain_buf.zeroize();

    let decrypted = Zeroizing::new(
        cipher
            .decrypt(nonce, ciphertext.as_ref())
            .map_err(|_| "Decryption failed".to_string())?,
    );
    let text = Zeroizing::new(
        String::from_utf8(decrypted.to_vec()).map_err(|_| "UTF-8 error".to_string())?,
    );
    let out = use_fn(&text);
    key_bytes.zeroize();
    Ok(out)
}

fn gh_headers(token: &str) -> Result<Headers> {
    let mut headers = Headers::new();
    headers.set("Authorization", &format!("Bearer {token}"))?;
    headers.set("Accept", "application/vnd.github+json")?;
    headers.set("User-Agent", "korx-web2apk-rust-worker/1.0")?;
    headers.set("X-GitHub-Api-Version", "2022-11-28")?;
    Ok(headers)
}

#[event(fetch)]
async fn main(mut req: Request, env: Env, _ctx: Context) -> Result<Response> {
    if req.method() == Method::Options {
        return with_cors(Response::empty()?.with_status(204), &req, &env);
    }

    let url = req.url()?;
    let path = url.path().to_string();

    if path == "/api/health" && req.method() == Method::Get {
        let configured = env.secret("GITHUB_TOKEN").is_ok();
        return json_resp(
            &serde_json::json!({ "ok": true, "engine": "rust-workers-rs", "configured": configured }),
            200,
            &req,
            &env,
        );
    }

    // Strict CORS check for mutating / API routes when Origin header is present
    if req.headers().get("Origin").ok().flatten().is_some() && cors_origin(&req, &env).is_none() {
        return err_resp("Origin not allowed by CORS policy.", 403, &req, &env);
    }

    let token = match env.secret("GITHUB_TOKEN") {
        Ok(s) => Zeroizing::new(s.to_string()),
        Err(_) => return err_resp("GITHUB_TOKEN secret is not configured.", 500, &req, &env),
    };

    let owner = env.var("GITHUB_OWNER")?.to_string();
    let repo = env.var("GITHUB_REPO")?.to_string();
    let branch = env.var("GITHUB_BRANCH")?.to_string();
    let workflow = env.var("GITHUB_WORKFLOW")?.to_string();
    let base_api = format!("https://api.github.com/repos/{owner}/{repo}");

    if path == "/api/dispatch" && req.method() == Method::Post {
        if !check_rate_limit(&req, &env) {
            return err_resp("تم تجاوز حد الطلبات المسموح. حاول بعد دقيقة.", 429, &req, &env);
        }

        let body: DispatchBody = match req.json().await {
            Ok(b) => b,
            Err(_) => return err_resp("Invalid JSON payload.", 400, &req, &env),
        };

        let mut clean_inputs = match sanitize_and_validate_inputs(&body.inputs) {
            Ok(v) => v,
            Err(msg) => return err_resp(&msg, 400, &req, &env),
        };

        let sensitive_json = serde_json::json!({
            "keystore_base64": body.inputs.get("keystore_base64").cloned().unwrap_or_default(),
            "keystore_password": body.inputs.get("keystore_password").cloned().unwrap_or_default(),
            "key_password": body.inputs.get("key_password").cloned().unwrap_or_default(),
        })
        .to_string();

        let payload_str = match seal_and_unwrap_ephemeral(sensitive_json, |sealed_text| {
            if let Ok(map) = serde_json::from_str::<HashMap<String, String>>(sealed_text) {
                for (k, v) in map {
                    clean_inputs.insert(k, v);
                }
            }
            serde_json::json!({
                "ref": branch,
                "inputs": clean_inputs,
            })
            .to_string()
        }) {
            Ok(s) => Zeroizing::new(s),
            Err(e) => return err_resp(&e, 500, &req, &env),
        };

        let mut headers = gh_headers(&token)?;
        headers.set("Content-Type", "application/json")?;
        let mut init = RequestInit::new();
        init.with_method(Method::Post)
            .with_headers(headers)
            .with_body(Some(payload_str.as_str().into()));

        let gh_req = Request::new_with_init(
            &format!("{base_api}/actions/workflows/{workflow}/dispatches"),
            &init,
        )?;
        let mut gh_res = Fetch::Request(gh_req).send().await?;

        if gh_res.status_code() >= 400 {
            let err_txt = gh_res.text().await.unwrap_or_default();
            return json_resp(
                &serde_json::json!({ "error": "GitHub dispatch failed", "details": err_txt }),
                gh_res.status_code(),
                &req,
                &env,
            );
        }

        let job_hash = hex::encode(Sha256::digest(
            clean_inputs.get("job_id").map(|s| s.as_bytes()).unwrap_or(b""),
        ));
        return json_resp(
            &serde_json::json!({ "ok": true, "jobHash": job_hash }),
            202,
            &req,
            &env,
        );
    }

    if path.starts_with("/api/runs/") && req.method() == Method::Get {
        let query: HashMap<String, String> = url.query_pairs().into_owned().collect();
        let run_id_param = query.get("runId");
        let dispatched_at: f64 = query
            .get("dispatchedAt")
            .and_then(|s| s.parse().ok())
            .unwrap_or(0.0);

        let mut matched_run: Option<WorkflowRun> = None;
        if let Some(run_id) = run_id_param {
            let mut init = RequestInit::new();
            init.with_method(Method::Get).with_headers(gh_headers(&token)?);
            let gh_req = Request::new_with_init(&format!("{base_api}/actions/runs/{run_id}"), &init)?;
            let mut res = Fetch::Request(gh_req).send().await?;
            if res.status_code() == 200 {
                matched_run = res.json::<WorkflowRun>().await.ok();
            }
        } else {
            let mut init = RequestInit::new();
            init.with_method(Method::Get).with_headers(gh_headers(&token)?);
            let gh_req = Request::new_with_init(
                &format!("{base_api}/actions/workflows/{workflow}/runs?event=workflow_dispatch&per_page=10"),
                &init,
            )?;
            let mut res = Fetch::Request(gh_req).send().await?;
            if res.status_code() == 200 {
                if let Ok(list) = res.json::<WorkflowRunsResponse>().await {
                    for r in list.workflow_runs.unwrap_or_default() {
                        let created_ms = js_sys_parse_iso(&r.created_at);
                        if created_ms >= dispatched_at - 15_000.0 {
                            matched_run = Some(r);
                            break;
                        }
                    }
                }
            }
        }

        let Some(run) = matched_run else {
            return json_resp(
                &serde_json::json!({ "status": "searching", "runId": null, "artifacts": [] }),
                200,
                &req,
                &env,
            );
        };

        let mut artifacts: Vec<ArtifactItem> = Vec::new();
        if run.status == "completed" && run.conclusion.as_deref() == Some("success") {
            let mut init = RequestInit::new();
            init.with_method(Method::Get).with_headers(gh_headers(&token)?);
            let gh_req = Request::new_with_init(
                &format!("{base_api}/actions/runs/{}/artifacts", run.id),
                &init,
            )?;
            let mut res = Fetch::Request(gh_req).send().await?;
            if res.status_code() == 200 {
                if let Ok(art) = res.json::<ArtifactsResponse>().await {
                    artifacts = art.artifacts.unwrap_or_default();
                }
            }
        }

        return json_resp(
            &serde_json::json!({
                "runId": run.id,
                "htmlUrl": run.html_url,
                "status": run.status,
                "conclusion": run.conclusion,
                "artifacts": artifacts,
            }),
            200,
            &req,
            &env,
        );
    }

    if path.starts_with("/api/artifacts/") && path.ends_with("/download") && req.method() == Method::Get {
        let parts: Vec<&str> = path.split('/').collect();
        let artifact_id = parts.get(3).copied().unwrap_or("");
        if !artifact_id.chars().all(|c| c.is_ascii_digit()) || artifact_id.is_empty() {
            return err_resp("Invalid artifact ID.", 400, &req, &env);
        }

        let query: HashMap<String, String> = url.query_pairs().into_owned().collect();
        let raw_name = query.get("name").map(|s| s.as_str()).unwrap_or("artifact");
        let safe_name: String = raw_name
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-') { c } else { '_' })
            .collect();

        let mut init = RequestInit::new();
        init.with_method(Method::Get)
            .with_headers(gh_headers(&token)?)
            .with_redirect(RequestRedirect::Manual);

        let gh_req = Request::new_with_init(
            &format!("{base_api}/actions/artifacts/{artifact_id}/zip"),
            &init,
        )?;
        let mut gh_res = Fetch::Request(gh_req).send().await?;
        let status = gh_res.status_code();

        if matches!(status, 301 | 302 | 303 | 307 | 308) {
            if let Some(location) = gh_res.headers().get("Location").ok().flatten() {
                let redirect_url = Url::parse(&location)?;
                return Response::redirect(redirect_url);
            }
            return err_resp("GitHub returned redirect without Location header.", 502, &req, &env);
        }

        if status >= 400 {
            let err_body = gh_res.text().await.unwrap_or_default();
            return json_resp(
                &serde_json::json!({
                    "error": format!("GitHub artifact error (HTTP {status})"),
                    "details": err_body,
                }),
                status,
                &req,
                &env,
            );
        }

        let bytes = gh_res.bytes().await?;
        let resp = Response::from_bytes(bytes)?;
        let mut out = with_cors(resp, &req, &env)?;
        out.headers_mut().set("Content-Type", "application/zip")?;
        out.headers_mut().set(
            "Content-Disposition",
            &format!("attachment; filename=\"{safe_name}.zip\""),
        )?;
        return Ok(out);
    }

    err_resp("Not Found", 404, &req, &env)
}

fn js_sys_parse_iso(iso: &str) -> f64 {
    Date::new(DateInit::String(iso.to_string())).as_millis() as f64
}
