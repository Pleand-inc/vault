pub const KIND_OF_A_KEY: &str = "key";
pub const LEVEL_OF_AN_ASKED_KEY: &str = "asked";
pub const LEVEL_OF_A_MAKER: &str = "maker";
pub const MOST_CHARACTERS_OF_AN_ENVIRONMENT: usize = 32;
const HTTPS: &str = "https://";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Scheme {
    XApiKey,
    ApikeyAndBearer,
    Sigv4,
    Bearer,
}

impl Scheme {
    pub const EACH: [Self; 4] = [
        Self::XApiKey,
        Self::ApikeyAndBearer,
        Self::Sigv4,
        Self::Bearer,
    ];

    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::XApiKey => "x-api-key",
            Self::ApikeyAndBearer => "apikey-and-bearer",
            Self::Sigv4 => "sigv4",
            Self::Bearer => "bearer",
        }
    }

    #[must_use]
    pub fn of_the_name(name: &str) -> Option<Self> {
        Self::EACH.into_iter().find(|scheme| scheme.name() == name)
    }
}

fn is_of_an_environment(character: char) -> bool {
    character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
}

#[must_use]
pub fn is_an_environment(word: &str) -> bool {
    !word.is_empty()
        && word.len() <= MOST_CHARACTERS_OF_AN_ENVIRONMENT
        && word.chars().all(is_of_an_environment)
}

fn is_of_a_host(character: char) -> bool {
    character.is_ascii_alphanumeric() || matches!(character, '.' | '-' | ':')
}

#[must_use]
pub fn host_and_path_of(address: &str) -> Option<(String, String)> {
    let rest = address.strip_prefix(HTTPS)?;
    let (host, path) = match rest.split_once('/') {
        Some((host, path)) => (host, format!("/{path}")),
        None => (rest, String::from("/")),
    };
    let names_a_host = !host.is_empty() && host.chars().all(is_of_a_host);
    let is_a_path_alone = !path.contains(['?', '#']);
    (names_a_host && is_a_path_alone).then(|| (host.to_owned(), path))
}

fn has_a_name_and_a_port_of_digits(host: &str) -> bool {
    let (name, port) = host.split_once(':').unwrap_or((host, ""));
    !name.is_empty() && port.chars().all(|character| character.is_ascii_digit())
}

fn begins_with_two_digits_of_an_escape(after_a_percent_sign: &str) -> bool {
    after_a_percent_sign
        .chars()
        .take(2)
        .filter(char::is_ascii_hexdigit)
        .count()
        == 2
}

fn is_a_path_that_can_be_read(path: &str) -> bool {
    !path.contains(|character: char| character.is_ascii_control())
        && path
            .split('%')
            .skip(1)
            .all(begins_with_two_digits_of_an_escape)
}

#[must_use]
pub fn is_an_address_for_a_new_key(address: &str) -> bool {
    host_and_path_of(address).is_some_and(|(host, path)| {
        has_a_name_and_a_port_of_digits(&host) && is_a_path_that_can_be_read(&path)
    })
}

#[cfg(test)]
mod tests {
    use super::{
        host_and_path_of, is_an_address_for_a_new_key, is_an_environment, Scheme,
        MOST_CHARACTERS_OF_AN_ENVIRONMENT,
    };

    #[test]
    fn each_scheme_is_found_by_its_name() {
        for (name, scheme) in [
            ("x-api-key", Some(Scheme::XApiKey)),
            ("apikey-and-bearer", Some(Scheme::ApikeyAndBearer)),
            ("sigv4", Some(Scheme::Sigv4)),
            ("bearer", Some(Scheme::Bearer)),
            ("basic", None),
            ("", None),
        ] {
            assert_eq!(Scheme::of_the_name(name), scheme, "{name}");
        }
    }

    #[test]
    fn an_environment_is_a_short_word_of_small_letters_digits_and_hyphens() {
        let longest = "a".repeat(MOST_CHARACTERS_OF_AN_ENVIRONMENT);
        for (word, is_one) in [
            ("production", true),
            ("7", true),
            ("eu-1", true),
            (longest.as_str(), true),
            (&format!("{longest}a"), false),
            ("", false),
            ("Production", false),
            ("pro_duction", false),
            ("운영", false),
        ] {
            assert_eq!(is_an_environment(word), is_one, "{word}");
        }
    }

    #[test]
    fn an_address_is_split_into_its_host_and_its_path() {
        for (address, host, path) in [
            ("https://api.example.com/v1/", "api.example.com", "/v1/"),
            ("https://api.example.com", "api.example.com", "/"),
            ("https://api.example.com:8443/", "api.example.com:8443", "/"),
        ] {
            assert_eq!(
                host_and_path_of(address),
                Some((host.to_owned(), path.to_owned())),
                "{address}"
            );
        }
    }

    #[test]
    fn a_new_key_goes_to_https_with_a_host_and_a_path_alone() {
        for (address, is_one) in [
            ("https://api.example.com/v1/", true),
            ("https://api.example.com", true),
            ("https://api.example.com:8443/v1/", true),
            ("https://intranet/v1/", true),
            ("https://api.example.com/%7Euser/", true),
            ("http://api.example.com/v1/", false),
            ("HTTPS://api.example.com/v1/", false),
            ("https:///v1/", false),
            ("https://:443/v1/", false),
            ("https://api.example.com:port/v1/", false),
            ("https://api.example.com:1:2/v1/", false),
            ("https://api.example.com/%zz", false),
            ("https://api.example.com/%7", false),
            ("https://api.example.com/a\tb", false),
            ("https://api.example.com/v1/?beta=true", false),
            ("https://api.example.com/v1/#x", false),
            ("https://api.example.com?x=1", false),
            ("https://user@api.example.com/v1/", false),
            ("https://api_x.example.com/v1/", false),
            ("https://[::1]/v1/", false),
        ] {
            assert_eq!(is_an_address_for_a_new_key(address), is_one, "{address}");
        }
    }
}
