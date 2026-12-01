use crate::model::{Provider, ProviderUsage, Status};
use std::path::PathBuf;

pub fn home() -> Option<PathBuf> {
    dirs::home_dir().map(|path| path.join(".copilot"))
}

#[cfg(any(windows, test))]
fn parse_usage(body: &serde_json::Value) -> Option<(crate::model::LimitWindow, Option<String>)> {
    let chat = &body["quota_snapshots"]["chat"];
    let used = chat["credits_used"].as_f64()?;
    let total = chat["entitlement"].as_f64()?;
    if total <= 0.0 || used < 0.0 {
        return None;
    }
    let plan = if body["access_type_sku"]
        .as_str()
        .is_some_and(|sku| sku.contains("free"))
    {
        Some("free".into())
    } else {
        body["copilot_plan"].as_str().map(str::to_owned)
    };
    Some((
        crate::model::LimitWindow {
            used_percent: Some(used / total * 100.0),
            resets_at: body["quota_reset_date_utc"].as_str().map(str::to_owned),
            window_minutes: 43_200,
        },
        plan,
    ))
}

#[cfg(windows)]
pub use windows::CopilotSource;

#[cfg(not(windows))]
pub struct CopilotSource;

#[cfg(not(windows))]
impl CopilotSource {
    pub fn new() -> Self {
        Self
    }

    pub fn force_next(&mut self) {}

    pub async fn read(&mut self) -> ProviderUsage {
        ProviderUsage::empty(
            Provider::Copilot,
            Status::Unavailable,
            "De momento solo en Windows.",
        )
    }
}

#[cfg(windows)]
mod windows {
    use super::{home, parse_usage, Provider, ProviderUsage, Status};
    use crate::activity::{self, LogLevel};
    use reqwest::{header, StatusCode};
    use serde_json::Value;
    use std::{
        path::Path,
        time::{Duration, Instant},
    };
    use windows_sys::Win32::Security::Credentials::{
        CredFree, CredReadW, CREDENTIALW, CRED_TYPE_GENERIC,
    };

    const NO_LOGIN: &str = "Inicia sesión en Copilot CLI (`copilot`, luego `/login`).";
    const TTL: u64 = 60;

    pub struct CopilotSource {
        client: reqwest::Client,
        cached: Option<ProviderUsage>,
        next_attempt: Option<Instant>,
        backoff_secs: u64,
    }

    impl CopilotSource {
        pub fn new() -> Self {
            Self {
                client: reqwest::Client::builder()
                    .user_agent("agent-gauge/0.1")
                    .timeout(Duration::from_secs(8))
                    .redirect(reqwest::redirect::Policy::none())
                    .build()
                    .expect("http client"),
                cached: None,
                next_attempt: None,
                backoff_secs: 0,
            }
        }

        pub fn force_next(&mut self) {
            if self.backoff_secs == 0 || !self.next_attempt.is_some_and(|at| at > Instant::now()) {
                self.next_attempt = None;
            }
        }

        pub async fn read(&mut self) -> ProviderUsage {
            if self.next_attempt.is_some_and(|at| at > Instant::now()) {
                if let Some(cached) = &self.cached {
                    return cached.clone();
                }
            }

            let result = self.fetch().await;
            let (usage, wait) = match result {
                Err(FetchError::RateLimited) => {
                    self.backoff_secs = (self.backoff_secs * 2).clamp(120, 900);
                    let message = format!(
                        "GitHub limita las consultas (429). Próximo intento en {} min",
                        self.backoff_secs.div_ceil(60)
                    );
                    activity::record("Copilot", LogLevel::Warn, &message);
                    let usage = self
                        .cached
                        .clone()
                        .filter(|usage| matches!(usage.status, Status::Ok))
                        .unwrap_or_else(|| {
                            ProviderUsage::empty(Provider::Copilot, Status::Error, message)
                        });
                    (usage, self.backoff_secs)
                }
                result => {
                    self.backoff_secs = 0;
                    let usage = match result {
                        Ok(usage) => usage,
                        Err(FetchError::Unavailable) => {
                            activity::record("Copilot", LogLevel::Warn, NO_LOGIN);
                            ProviderUsage::empty(Provider::Copilot, Status::Unavailable, NO_LOGIN)
                        }
                        Err(FetchError::Failed(message)) => {
                            activity::record("Copilot", LogLevel::Error, &message);
                            ProviderUsage::empty(Provider::Copilot, Status::Error, message)
                        }
                        Err(FetchError::RateLimited) => unreachable!(),
                    };
                    (usage, TTL)
                }
            };
            self.next_attempt = Some(Instant::now() + Duration::from_secs(wait));
            self.cached = Some(usage.clone());
            usage
        }

        async fn fetch(&self) -> Result<ProviderUsage, FetchError> {
            let home = home().ok_or(FetchError::Unavailable)?;
            let login = login(&home)?;
            let token = credential(&login).ok_or(FetchError::Unavailable)?;
            let mut authorization = header::HeaderValue::from_str(&format!("token {token}"))
                .map_err(|_| FetchError::Unavailable)?;
            authorization.set_sensitive(true);
            let response = self
                .client
                .get("https://api.github.com/copilot_internal/user")
                .header(header::AUTHORIZATION, authorization)
                .header(header::ACCEPT, "application/json")
                .send()
                .await
                .map_err(|_| {
                    FetchError::Failed("Sin conexión con GitHub. Comprueba tu conexión.".into())
                })?;
            match response.status() {
                StatusCode::TOO_MANY_REQUESTS => return Err(FetchError::RateLimited),
                StatusCode::UNAUTHORIZED => return Err(FetchError::Unavailable),
                status if !status.is_success() => {
                    return Err(FetchError::Failed(format!(
                        "GitHub respondió {}. Comprueba tu sesión de Copilot CLI.",
                        status.as_u16()
                    )))
                }
                _ => {}
            }
            let invalid = || {
                FetchError::Failed(
                    "Respuesta inesperada de GitHub. Actualiza Copilot CLI e inténtalo de nuevo."
                        .into(),
                )
            };
            let body = response.json::<Value>().await.map_err(|_| invalid())?;
            let (primary, plan) = parse_usage(&body).ok_or_else(invalid)?;
            let chat = &body["quota_snapshots"]["chat"];
            activity::record(
                "Copilot",
                LogLevel::Ok,
                format!(
                    "Uso leído: {} de {} créditos",
                    chat["credits_used"], chat["entitlement"]
                ),
            );
            Ok(ProviderUsage {
                provider: Provider::Copilot,
                status: Status::Ok,
                message: None,
                plan,
                primary: Some(primary),
                secondary: None,
                tokens_5h: None,
                observed_at: Some(chrono::Utc::now().to_rfc3339()),
            })
        }
    }

    enum FetchError {
        Unavailable,
        RateLimited,
        Failed(String),
    }

    fn login(home: &Path) -> Result<String, FetchError> {
        let invalid = || {
            FetchError::Failed("No se pudo leer la configuración de Copilot. Vuelve a iniciar sesión en Copilot CLI.".into())
        };
        let raw = std::fs::read_to_string(home.join("config.json")).map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                FetchError::Unavailable
            } else {
                invalid()
            }
        })?;
        let json = raw
            .lines()
            .filter(|line| !line.trim_start().starts_with("//"))
            .collect::<Vec<_>>()
            .join("\n");
        let body: Value = serde_json::from_str(&json).map_err(|_| invalid())?;
        body["lastLoggedInUser"]["login"]
            .as_str()
            .filter(|login| !login.is_empty() && !login.contains('\0'))
            .map(str::to_owned)
            .ok_or(FetchError::Unavailable)
    }

    fn credential(login: &str) -> Option<String> {
        let target: Vec<u16> = format!("https://github.com:{login}.copilot-cli")
            .encode_utf16()
            .chain([0])
            .collect();
        let mut raw = std::ptr::null_mut::<CREDENTIALW>();
        // SAFETY: target is NUL-terminated and raw receives an owned Win32 allocation on success.
        unsafe {
            if CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut raw) == 0 {
                return None;
            }
            let size = (*raw).CredentialBlobSize as usize;
            let blob = (*raw).CredentialBlob;
            let token = if size != 0 && size.is_multiple_of(2) && !blob.is_null() {
                let units: Vec<_> = std::slice::from_raw_parts(blob, size)
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .copied()
                    .map(u16::from_le_bytes)
                    .collect();
                String::from_utf16(&units).ok()
            } else {
                None
            };
            CredFree(raw.cast());
            token
                .map(|token| token.trim_end_matches('\0').to_owned())
                .filter(|token| !token.is_empty())
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    #[test]
    fn parses_monthly_free_chat_credits() {
        let body = json!({
            "access_type_sku": "free_limited_copilot", "copilot_plan": "individual",
            "quota_reset_date_utc": "2027-01-01T00:00:00.000Z",
            "quota_snapshots": {"chat": {"credits_used": 24, "entitlement": 200, "remaining": 176}}
        });
        let (window, plan) = super::parse_usage(&body).unwrap();
        assert_eq!(window.used_percent, Some(12.0));
        assert_eq!(window.window_minutes, 43_200);
        assert_eq!(
            window.resets_at.as_deref(),
            body["quota_reset_date_utc"].as_str()
        );
        assert_eq!(plan.as_deref(), Some("free"));
        let mut body = body;
        body["quota_snapshots"]["chat"]["entitlement"] = json!(0);
        assert!(super::parse_usage(&body).is_none());
    }
}
