use std::ffi::OsString;
use std::net::IpAddr;

const NAMES_OF_THE_PROXY: [&str; 2] = ["HTTPS_PROXY", "https_proxy"];
const NAMES_OF_THE_HOSTS_WITHOUT_ONE: [&str; 2] = ["NO_PROXY", "no_proxy"];
const EACH_HOST: &str = "*";
const SOCKS: &str = "socks5";
const SOCKS_THAT_LOOKS_UP_THE_HOST: &str = "socks5h";
const BITS_OF_AN_ADDRESS: u32 = 128;
const BITS_BEFORE_AN_ADDRESS_OF_VERSION_FOUR: u32 = 96;

#[derive(Debug, PartialEq, Eq)]
enum Exception {
    EachHost,
    Network { start: IpAddr, prefix: u32 },
    Address { address: IpAddr, port: String },
    Domain { name: String, port: String },
    HostsUnder { domain: String, port: String },
}

fn host_and_port(text: &str) -> (&str, &str) {
    if let Some((host, after)) = text.strip_prefix('[').and_then(|text| text.split_once(']')) {
        return (host, after.strip_prefix(':').unwrap_or_default());
    }
    match text.split_once(':') {
        Some((host, port)) if !port.contains(':') => (host, port),
        Some(_) | None => (text, ""),
    }
}

fn network_in(text: &str) -> Option<Exception> {
    let (start, prefix) = text.split_once('/')?;
    let start: IpAddr = start.parse().ok()?;
    let prefix: u32 = prefix.parse().ok()?;
    let longest = if start.is_ipv4() { 32 } else { 128 };
    (prefix <= longest).then_some(Exception::Network { start, prefix })
}

fn bits_of(address: IpAddr) -> u128 {
    match address {
        IpAddr::V4(address) => address.to_ipv6_mapped().to_bits(),
        IpAddr::V6(address) => address.to_bits(),
    }
}

fn is_in_the_network(address: IpAddr, start: IpAddr, prefix: u32) -> bool {
    let shared = if start.is_ipv4() {
        BITS_BEFORE_AN_ADDRESS_OF_VERSION_FOUR + prefix
    } else {
        prefix
    };
    let first_bits =
        |address| bits_of(address).checked_shr(BITS_OF_AN_ADDRESS.saturating_sub(shared));
    first_bits(address) == first_bits(start)
}

impl Exception {
    fn read(text: &str) -> Option<Self> {
        let text = text.trim().to_lowercase();
        if text == EACH_HOST {
            return Some(Self::EachHost);
        }
        if let Some(network) = network_in(&text) {
            return Some(network);
        }
        let (host, port) = host_and_port(&text);
        let port = port.to_owned();
        if let Ok(address) = host.parse() {
            return Some(Self::Address { address, port });
        }
        let domain = host
            .strip_prefix('*')
            .filter(|after| after.starts_with('.'))
            .unwrap_or(host);
        if domain.is_empty() {
            return None;
        }
        Some(if domain.starts_with('.') {
            Self::HostsUnder {
                domain: domain.to_owned(),
                port,
            }
        } else {
            Self::Domain {
                name: domain.to_owned(),
                port,
            }
        })
    }

    fn names(&self, host: &str, port: &str) -> bool {
        let is_the_port = |named: &str| named.is_empty() || named == port;
        match self {
            Self::EachHost => true,
            Self::Network { start, prefix } => host
                .parse()
                .is_ok_and(|address| is_in_the_network(address, *start, *prefix)),
            Self::Address { address, port } => host.parse() == Ok(*address) && is_the_port(port),
            Self::Domain { name, port } => {
                (host == name || host.ends_with(&format!(".{name}"))) && is_the_port(port)
            }
            Self::HostsUnder { domain, port } => host.ends_with(domain) && is_the_port(port),
        }
    }
}

#[derive(Debug)]
pub struct ProxyOfTheEnvironment {
    address: Option<String>,
    exceptions: Vec<Exception>,
}

fn with_its_scheme(address: &str) -> String {
    match address.split_once("://") {
        None => format!("http://{address}"),
        Some((SOCKS, after)) => format!("{SOCKS_THAT_LOOKS_UP_THE_HOST}://{after}"),
        Some(_) => address.to_owned(),
    }
}

impl ProxyOfTheEnvironment {
    pub fn read(value_of: impl Fn(&str) -> Option<OsString>) -> Self {
        let first_of = |names: [&str; 2]| {
            names
                .into_iter()
                .filter_map(&value_of)
                .find(|value| !value.is_empty())
                .map(|value| value.to_string_lossy().into_owned())
        };
        Self {
            address: first_of(NAMES_OF_THE_PROXY).map(|address| with_its_scheme(address.trim())),
            exceptions: first_of(NAMES_OF_THE_HOSTS_WITHOUT_ONE)
                .unwrap_or_default()
                .split(',')
                .filter_map(Exception::read)
                .collect(),
        }
    }

    #[must_use]
    pub fn for_the_host(&self, host: &str, port: &str) -> Option<&str> {
        let host = host.trim_matches(['[', ']']).to_lowercase();
        let goes_without = self
            .exceptions
            .iter()
            .any(|exception| exception.names(&host, port));
        self.address.as_deref().filter(|_address| !goes_without)
    }
}

#[cfg(test)]
mod tests {
    use super::ProxyOfTheEnvironment;
    use std::ffi::OsString;

    const PROXY: &str = "http://proxy.example.com:3128";

    fn proxy_of(variables: &[(&str, &str)]) -> ProxyOfTheEnvironment {
        ProxyOfTheEnvironment::read(|name| {
            variables
                .iter()
                .find(|(set, _)| *set == name)
                .map(|(_, value)| OsString::from(value))
        })
    }

    fn goes_through_the_proxy(exceptions: &str, host: &str, port: &str) -> bool {
        proxy_of(&[("HTTPS_PROXY", PROXY), ("NO_PROXY", exceptions)])
            .for_the_host(host, port)
            .is_some()
    }

    #[test]
    fn the_proxy_is_that_of_the_first_variable_that_is_set() {
        let address = |variables: &[(&str, &str)]| {
            proxy_of(variables)
                .for_the_host("example.com", "443")
                .map(ToOwned::to_owned)
        };

        for (variables, expected) in [
            (
                &[("HTTPS_PROXY", PROXY), ("https_proxy", "http://other")][..],
                Some(PROXY),
            ),
            (&[("HTTPS_PROXY", ""), ("https_proxy", PROXY)], Some(PROXY)),
            (&[("HTTPS_PROXY", "proxy.example.com:3128")], Some(PROXY)),
            (
                &[("HTTPS_PROXY", "socks5://127.0.0.1:1080")],
                Some("socks5h://127.0.0.1:1080"),
            ),
            (&[("ALL_PROXY", PROXY), ("HTTP_PROXY", PROXY)], None),
        ] {
            assert_eq!(address(variables).as_deref(), expected, "{variables:?}");
        }
    }

    #[test]
    fn a_host_that_an_exception_names_goes_without_the_proxy() {
        for (exceptions, host) in [
            ("*", "example.com"),
            ("other.com, Example.com ", "example.com"),
            ("example.com", "updates.EXAMPLE.com"),
            (".example.com", "updates.example.com"),
            ("*.example.com", "updates.example.com"),
            ("example.com:8443", "example.com"),
            ("127.0.0.1", "127.0.0.1"),
            ("127.0.0.1:8443", "127.0.0.1"),
            ("[::1]:8443", "[::1]"),
            ("::1", "[::1]"),
            ("10.0.0.0/8", "10.1.2.3"),
            ("fd00::/8", "[fd00::1]"),
            ("0.0.0.0/0", "10.1.2.3"),
        ] {
            assert!(
                !goes_through_the_proxy(exceptions, host, "8443"),
                "{exceptions} {host}"
            );
        }
        let in_lower_case = proxy_of(&[("https_proxy", PROXY), ("no_proxy", "example.com")]);
        assert_eq!(in_lower_case.for_the_host("example.com", "443"), None);
    }

    #[test]
    fn another_host_goes_through_the_proxy() {
        for (exceptions, host) in [
            ("", "example.com"),
            (",:8443", "example.com"),
            ("example.com", "an-example.com"),
            (".example.com", "example.com"),
            ("*.example.com", "example.com"),
            ("example.com:443", "example.com"),
            ("127.0.0.1", "127.0.0.2"),
            ("127.0.0.1:443", "127.0.0.1"),
            ("10.0.0.0/8", "11.1.2.3"),
            ("10.0.0.0/33", "10.0.0.0"),
            ("fd00::/8", "10.1.2.3"),
        ] {
            assert!(
                goes_through_the_proxy(exceptions, host, "8443"),
                "{exceptions} {host}"
            );
        }
    }
}
