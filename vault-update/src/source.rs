use std::fmt;
use ureq::http::Uri;

const START_OF_A_REPOSITORY: &str = "github:";
const HTTPS: &str = "https";
const LONGEST_NAME_ON_GITHUB: usize = 100;

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NotARepository(String),
    NotAFolder(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotARepository(text) => write!(
                formatter,
                "github 출처는 github:소유자/저장소 꼴이어야 합니다: {text:?}"
            ),
            Self::NotAFolder(text) => write!(
                formatter,
                "업데이트 출처는 github:소유자/저장소 또는 https://…/ 꼴이어야 합니다: {text:?}"
            ),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Source {
    Folder(String),
    Repository { owner: String, name: String },
}

impl fmt::Display for Source {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Folder(address) => formatter.write_str(address),
            Self::Repository { owner, name } => {
                write!(formatter, "{START_OF_A_REPOSITORY}{owner}/{name}")
            }
        }
    }
}

fn is_a_name_on_github(text: &str) -> bool {
    (1..=LONGEST_NAME_ON_GITHUB).contains(&text.len())
        && !matches!(text, "." | "..")
        && text
            .chars()
            .all(|each| each.is_ascii_alphanumeric() || matches!(each, '.' | '_' | '-'))
}

fn stands_in_an_address(byte: u8) -> bool {
    byte.is_ascii_graphic()
        && !matches!(
            byte,
            b'"' | b'<' | b'>' | b'\\' | b'^' | b'`' | b'{' | b'|' | b'}'
        )
}

fn with_escapes(path: &str) -> String {
    path.bytes()
        .map(|byte| {
            if stands_in_an_address(byte) {
                char::from(byte).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect()
}

fn has_whole_escapes(path: &str) -> bool {
    path.split('%').skip(1).all(|after| {
        let digits = after.chars().take(2);
        digits.filter(char::is_ascii_hexdigit).count() == 2
    })
}

fn address_of_a_folder(text: &str) -> Option<String> {
    let (scheme, rest) = text.split_once("://")?;
    let (host, path) = rest.split_once('/').unwrap_or((rest, ""));
    if !scheme.eq_ignore_ascii_case(HTTPS)
        || text.contains(['?', '#'])
        || host.contains('@')
        || !has_whole_escapes(path)
    {
        return None;
    }
    let address = format!("{HTTPS}://{host}/{}", with_escapes(path));
    let read: Uri = address.parse().ok()?;
    read.host().filter(|host| !host.is_empty())?;
    Some(if address.ends_with('/') {
        address
    } else {
        address + "/"
    })
}

impl Source {
    pub fn read(text: &str) -> Result<Self, Failure> {
        let text = text.trim();
        if let Some(repository) = text.strip_prefix(START_OF_A_REPOSITORY) {
            return repository
                .split_once('/')
                .filter(|(owner, name)| is_a_name_on_github(owner) && is_a_name_on_github(name))
                .map(|(owner, name)| Self::Repository {
                    owner: owner.to_owned(),
                    name: name.to_owned(),
                })
                .ok_or_else(|| Failure::NotARepository(text.to_owned()));
        }
        address_of_a_folder(text)
            .map(Self::Folder)
            .ok_or_else(|| Failure::NotAFolder(text.to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::Source;

    #[test]
    fn a_source_is_kept_in_one_form() {
        for (written, kept) in [
            (" github:example/vault\n", "github:example/vault"),
            (
                "https://updates.example.com/vault/",
                "https://updates.example.com/vault/",
            ),
            (
                "https://updates.example.com/vault",
                "https://updates.example.com/vault/",
            ),
            (
                "HTTPS://updates.example.com:8443",
                "https://updates.example.com:8443/",
            ),
            (
                "https://example.com/a b/%ea",
                "https://example.com/a%20b/%ea/",
            ),
            ("https://[::1]:8443/금", "https://[::1]:8443/%EA%B8%88/"),
        ] {
            assert_eq!(Source::read(written).unwrap().to_string(), kept);
        }
    }

    #[test]
    fn another_text_is_refused_with_the_form_of_a_source() {
        for text in [
            "",
            "example/vault",
            "ftp://example.com/",
            "http://updates.example.com/",
            "https://",
            "https:///vault",
            "https://:443/",
            "https://name@updates.example.com/",
            "https://updates.example.com/?a=1",
            "https://updates.example.com/#a",
            "https://updates.example.com/%zz",
            "https://updates example.com/",
        ] {
            let failure = Source::read(text).unwrap_err().to_string();

            assert_eq!(
                failure,
                format!("업데이트 출처는 github:소유자/저장소 또는 https://…/ 꼴이어야 합니다: {text:?}")
            );
        }
        for text in [
            "github:example",
            "github:/vault",
            "github:a/b/c",
            "github:../vault",
            "github:a/.",
            "github:a/b c",
            &format!("github:a/{}", "b".repeat(101)),
        ] {
            let failure = Source::read(text).unwrap_err().to_string();

            assert_eq!(
                failure,
                format!("github 출처는 github:소유자/저장소 꼴이어야 합니다: {text:?}")
            );
        }
    }
}
