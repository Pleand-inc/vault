use std::fmt;
use std::net::Ipv6Addr;

const HOSTS_OF_THIS_COMPUTER: [&str; 3] = ["localhost", "127.0.0.1", "::1"];
const HTTP: &str = "http";
const HTTPS: &str = "https";

#[derive(Debug, PartialEq, Eq)]
pub enum Failure {
    NotRead(String),
    AnotherScheme(String),
    NotAscii(String),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotRead(written) => {
                write!(formatter, "사이트 주소를 해석할 수 없습니다: {written}")
            }
            Self::AnotherScheme(written) => {
                write!(formatter, "http 또는 https 주소만 됩니다: {written}")
            }
            Self::NotAscii(written) => write!(
                formatter,
                "국제화 도메인은 punycode(xn--…)로 적어 주세요: {written}"
            ),
        }
    }
}

struct Origin {
    scheme: String,
    host: String,
    port: String,
}

fn is_a_scheme(text: &str) -> bool {
    text.starts_with(|first: char| first.is_ascii_alphabetic())
        && text
            .chars()
            .all(|each| each.is_ascii_alphanumeric() || matches!(each, '+' | '-' | '.'))
}

fn may_stand_in_a_host(character: char) -> bool {
    !character.is_ascii()
        || character.is_ascii_alphanumeric()
        || "-._~!$&'()*+,;=\"<>".contains(character)
}

fn begins_with_two_digits(after_a_percent_sign: &str) -> bool {
    let digits = after_a_percent_sign.chars().take(2);
    digits.filter(char::is_ascii_hexdigit).count() == 2
}

fn has_whole_escapes(text: &str) -> bool {
    text.split('%').skip(1).all(begins_with_two_digits)
}

fn is_a_name_and_a_password(text: &str) -> bool {
    has_whole_escapes(text)
        && text
            .chars()
            .all(|each| each.is_ascii_alphanumeric() || "-._:~!$&'()*+,;=%@".contains(each))
}

fn host_in_brackets(text: &str) -> Option<(String, String)> {
    let (address, after) = text.strip_prefix('[')?.rsplit_once(']')?;
    address
        .parse::<Ipv6Addr>()
        .is_ok()
        .then(|| (address.to_owned(), after.to_owned()))
}

fn host_without_brackets(text: &str) -> Option<(String, String)> {
    let (host, port) = match text.split_once(':') {
        Some((host, port)) => (host, format!(":{port}")),
        None => (text, String::new()),
    };
    host.chars()
        .all(may_stand_in_a_host)
        .then(|| (host.to_owned(), port))
}

fn host_and_port_in(text: &str) -> Option<(String, String)> {
    let (host, after) = if text.starts_with('[') {
        host_in_brackets(text)
    } else {
        host_without_brackets(text)
    }?;
    let port = if after.is_empty() {
        ""
    } else {
        after.strip_prefix(':')?
    };
    port.chars()
        .all(|each| each.is_ascii_digit())
        .then(|| (host, port.to_owned()))
}

fn origin_in(address: &str) -> Option<Origin> {
    if address.contains(|each: char| each.is_ascii_control()) {
        return None;
    }
    let (address, fragment) = address.split_once('#').unwrap_or((address, ""));
    let (address, _query) = address.split_once('?').unwrap_or((address, ""));
    let (scheme, rest) = address.split_once("://")?;
    let (authority, path) = rest.split_once('/').unwrap_or((rest, ""));
    let (person, host) = authority.rsplit_once('@').unwrap_or(("", authority));
    if !is_a_scheme(scheme)
        || !is_a_name_and_a_password(person)
        || !has_whole_escapes(path)
        || !has_whole_escapes(fragment)
    {
        return None;
    }
    let (host, port) = host_and_port_in(host)?;
    (!host.is_empty()).then(|| Origin {
        scheme: scheme.to_ascii_lowercase(),
        host,
        port,
    })
}

fn port_that_goes_without_saying(scheme: &str) -> &'static str {
    if scheme == HTTPS {
        "443"
    } else {
        "80"
    }
}

fn with_the_port(host: &str, port: &str) -> String {
    let host = if host.contains(':') {
        format!("[{host}]")
    } else {
        host.to_owned()
    };
    if port.is_empty() {
        host
    } else {
        format!("{host}:{port}")
    }
}

pub fn address_of_a_login(written: &str) -> Result<String, Failure> {
    let trimmed = written.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }
    let address = if trimmed.contains("://") {
        trimmed.to_owned()
    } else {
        format!("{HTTPS}://{trimmed}")
    };
    let origin = origin_in(&address).ok_or_else(|| Failure::NotRead(written.to_owned()))?;
    if ![HTTPS, HTTP].contains(&origin.scheme.as_str()) {
        return Err(Failure::AnotherScheme(written.to_owned()));
    }
    if !origin.host.is_ascii() {
        return Err(Failure::NotAscii(written.to_owned()));
    }
    let host = origin.host.to_ascii_lowercase();
    if !host.contains('.') && !HOSTS_OF_THIS_COMPUTER.contains(&host.as_str()) {
        return Err(Failure::NotRead(written.to_owned()));
    }
    let port = if origin.port == port_that_goes_without_saying(&origin.scheme) {
        ""
    } else {
        origin.port.as_str()
    };
    Ok(format!(
        "{}://{}",
        origin.scheme,
        with_the_port(&host, port)
    ))
}

pub fn label_of(address: &str) -> Option<String> {
    let origin = origin_in(address)?;
    let host = with_the_port(&origin.host, &origin.port);
    Some(if origin.scheme == HTTPS {
        host
    } else {
        format!("{}://{host}", origin.scheme)
    })
}

#[cfg(test)]
mod tests {
    use super::{address_of_a_login, label_of, Failure};

    #[test]
    fn an_address_of_a_login_is_its_origin() {
        for (written, address) in [
            ("Bank.example.com/login?next=1", "https://bank.example.com"),
            (" https://a.example.com:443/ ", "https://a.example.com"),
            ("http://a.example.com:80", "http://a.example.com"),
            ("http://a.example.com:443", "http://a.example.com:443"),
            ("HTTP://localhost:3000/a", "http://localhost:3000"),
            ("https://me:pw@a.example.com/", "https://a.example.com"),
            ("https://me@you@a.example.com/", "https://a.example.com"),
            ("https://a.example.com:", "https://a.example.com"),
            ("a.example.com:8443#top", "https://a.example.com:8443"),
            ("a.example.com?q=%zz", "https://a.example.com"),
            ("http://127.0.0.1:8080", "http://127.0.0.1:8080"),
            ("http://[::1]:3000", "http://[::1]:3000"),
            ("http://[::1]", "http://[::1]"),
            (" ", ""),
        ] {
            assert_eq!(address_of_a_login(written).as_deref(), Ok(address));
        }
    }

    #[test]
    fn an_address_of_another_scheme_and_a_host_outside_ascii_are_told_apart() {
        assert_eq!(
            address_of_a_login("ftp://example.com"),
            Err(Failure::AnotherScheme("ftp://example.com".to_owned()))
        );
        assert_eq!(
            address_of_a_login("https://금고.example"),
            Err(Failure::NotAscii("https://금고.example".to_owned()))
        );
    }

    #[test]
    fn an_address_that_cannot_be_read_is_told_as_it_was_written() {
        for written in [
            " intranet ",
            "https://exa mple.com",
            "https://a.example.com/\u{7}",
            "https://a.example.com/%zz",
            "https://a.example.com/#%z",
            "https://a%2e.example.com",
            "https://a.example.com:port",
            "https://a.example.com:1:2",
            "https://a b@a.example.com",
            "https://[1.2.3.4]",
            "https://[::1",
            "https://[::1]x",
            "https://",
            "://a.example.com",
            "1a://a.example.com",
        ] {
            assert_eq!(
                address_of_a_login(written),
                Err(Failure::NotRead(written.to_owned()))
            );
        }
    }

    #[test]
    fn a_label_leaves_out_https_alone() {
        for (address, label) in [
            ("https://b.example.com:8443", Some("b.example.com:8443")),
            ("http://localhost:3000", Some("http://localhost:3000")),
            ("https://[::1]:3000", Some("[::1]:3000")),
            ("https://B.example.com/path", Some("B.example.com")),
            ("b.example.com", None),
            ("", None),
        ] {
            assert_eq!(label_of(address).as_deref(), label, "{address}");
        }
    }
}
