use std::io::Cursor;
use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use hmac::{Hmac, Mac};
use serde::Serialize;
use sha2::{Digest, Sha256};
use wasm_bindgen::prelude::*;
use zeroize::{Zeroize, Zeroizing};
use zip::ZipArchive;

type HmacSha256 = Hmac<Sha256>;

const MAX_ZIP_ENTRIES: usize = 500;
const MAX_UNCOMPRESSED_BYTES: u64 = 50 * 1024 * 1024; // 50 MB

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZipInspectionResult {
    pub valid: bool,
    pub file_count: usize,
    pub has_index_html: bool,
    pub total_uncompressed_bytes: u64,
    pub sha256_hex: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ValidationResult {
    pub valid: bool,
    pub sanitized_app_name: String,
}

fn is_unsafe_zip_path(name: &str) -> bool {
    if name.is_empty() || name.contains('\0') {
        return true;
    }
    if name.starts_with('/') || name.starts_with('\\') {
        return true;
    }
    if name.len() >= 2 && name.as_bytes()[1] == b':' {
        return true;
    }
    for segment in name.split(&['/', '\\'][..]) {
        if segment == ".." {
            return true;
        }
    }
    false
}

#[wasm_bindgen]
pub fn inspect_zip_security(zip_bytes: &[u8]) -> Result<JsValue, JsValue> {
    let cursor = Cursor::new(zip_bytes);
    let mut archive = ZipArchive::new(cursor)
        .map_err(|e| JsValue::from_str(&format!("ملف ZIP غير صالح: {e}")))?;

    if archive.len() > MAX_ZIP_ENTRIES {
        return Err(JsValue::from_str("عدد الملفات داخل الأرشيف يتجاوز الحد المسموح."));
    }

    let mut total_bytes: u64 = 0;
    let mut has_index_html = false;

    for i in 0..archive.len() {
        let file = archive
            .by_index(i)
            .map_err(|e| JsValue::from_str(&format!("خطأ في قراءة عنصر ZIP: {e}")))?;
        let name = file.name().to_string();

        if is_unsafe_zip_path(&name) {
            return Err(JsValue::from_str(&format!(
                "تم حظر الملف لاحتوائه على مسار غير آمن (Path Traversal): {name}"
            )));
        }

        total_bytes = total_bytes.saturating_add(file.size());
        if total_bytes > MAX_UNCOMPRESSED_BYTES {
            return Err(JsValue::from_str("الحجم الإجمالي بعد فك الضغط يتجاوز 50MB (حماية Zip Bomb)."));
        }

        let lower = name.to_ascii_lowercase();
        if lower == "index.html" || lower.ends_with("/index.html") {
            has_index_html = true;
        }
    }

    if !has_index_html {
        return Err(JsValue::from_str("الأرشيف لا يحتوي على ملف index.html."));
    }

    let digest = Sha256::digest(zip_bytes);
    let result = ZipInspectionResult {
        valid: true,
        file_count: archive.len(),
        has_index_html,
        total_uncompressed_bytes: total_bytes,
        sha256_hex: hex::encode(digest),
    };

    serde_wasm_bindgen_compat(&result)
}

#[wasm_bindgen]
pub fn validate_build_inputs(
    app_name: &str,
    package_name: &str,
    source_type: &str,
    url: &str,
) -> Result<JsValue, JsValue> {
    let sanitized_app: String = app_name
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '`' | '$' | ';' | '|' | '&' | '<' | '>'))
        .collect::<String>()
        .trim()
        .to_string();

    if sanitized_app.is_empty() || sanitized_app.len() > 64 {
        return Err(JsValue::from_str("اسم التطبيق غير صالح أو يتجاوز 64 حرفاً."));
    }

    if !is_valid_package_name(package_name.trim()) {
        return Err(JsValue::from_str(
            "صيغة Package Name غير صالحة (يجب أن تكون مثل com.example.app).",
        ));
    }

    if source_type == "url" {
        let u = url.trim();
        let lower = u.to_ascii_lowercase();
        if !(lower.starts_with("https://") || lower.starts_with("http://")) {
            return Err(JsValue::from_str("الرابط يجب أن يبدأ بـ https:// أو http://"));
        }
        if u.chars().any(|c| c.is_whitespace() || matches!(c, '"' | '\'' | '`' | ';')) {
            return Err(JsValue::from_str("الرابط يحتوي على رموز غير مسموح بها."));
        }
    }

    let res = ValidationResult {
        valid: true,
        sanitized_app_name: sanitized_app,
    };
    serde_wasm_bindgen_compat(&res)
}

fn is_valid_package_name(pkg: &str) -> bool {
    let parts: Vec<&str> = pkg.split('.').collect();
    if parts.len() < 2 {
        return false;
    }
    parts.iter().all(|part| {
        let mut chars = part.chars();
        match chars.next() {
            Some(first) if first.is_ascii_alphabetic() => {
                chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
            }
            _ => false,
        }
    })
}

#[wasm_bindgen]
pub fn sha256_hex(data: &[u8]) -> String {
    hex::encode(Sha256::digest(data))
}

#[wasm_bindgen]
pub fn sign_request_hmac(payload: &str, secret: &str) -> Result<String, JsValue> {
    let key_bytes = Zeroizing::new(secret.as_bytes().to_vec());
    let mut mac = <HmacSha256 as Mac>::new_from_slice(&key_bytes)
        .map_err(|_| JsValue::from_str("فشل تهيئة مفتاح HMAC."))?;
    mac.update(payload.as_bytes());
    let result = mac.finalize().into_bytes();
    Ok(hex::encode(result))
}

#[wasm_bindgen]
pub fn seal_sensitive_aes_gcm(
    plaintext: &str,
    key_32: &[u8],
    nonce_12: &[u8],
) -> Result<String, JsValue> {
    if key_32.len() != 32 || nonce_12.len() != 12 {
        return Err(JsValue::from_str("مفتاح AES-256-GCM يجب أن يكون 32 بايت و Nonce 12 بايت."));
    }
    let mut key_buf = Zeroizing::new([0u8; 32]);
    key_buf.copy_from_slice(key_32);
    let mut plain_buf = Zeroizing::new(plaintext.as_bytes().to_vec());

    let cipher = Aes256Gcm::new_from_slice(&*key_buf)
        .map_err(|_| JsValue::from_str("فشل تهيئة التشفير."))?;
    let nonce = Nonce::from_slice(nonce_12);
    let ciphertext = cipher
        .encrypt(nonce, plain_buf.as_ref())
        .map_err(|_| JsValue::from_str("فشل تشفير البيانات."))?;

    plain_buf.zeroize();
    key_buf.zeroize();
    Ok(hex::encode(ciphertext))
}

fn serde_wasm_bindgen_compat<T: Serialize>(value: &T) -> Result<JsValue, JsValue> {
    let json = serde_json::to_string(value)
        .map_err(|e| JsValue::from_str(&format!("Serialization error: {e}")))?;
    Ok(JsValue::from_str(&json))
}
