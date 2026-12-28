use std::net::{Ipv4Addr, Ipv6Addr};

const SCHEMES_WITH_THEIR_PORTS: [(&str, u16); 2] = [("https", 443), ("http", 80)];
const HOSTS_OF_A_SERVER_ON_THIS_COMPUTER: [&str; 1] = ["127.0.0.1"];
const HOSTS_OF_A_PAGE_ON_THIS_COMPUTER: [&str; 3] = ["localhost", "127.0.0.1", "[::1]"];
const MARKS_THAT_END_THE_HOST_AND_THE_PORT: [char; 4] = ['/', '\\', '?', '#'];

struct Site {
    scheme: &'static str,
    host: String,
    port: u16,
}

fn is_a_port_that_is_written(port: &str, port_of_the_scheme: u16) -> bool {
    port.parse::<u16>()
        .is_ok_and(|number| number != port_of_the_scheme && number.to_string() == port)
}

fn is_of_a_name(character: char) -> bool {
    character.is_ascii_lowercase()
        || character.is_ascii_digit()
        || matches!(character, '.' | '-' | '_')
}

fn is_read_as_a_number(name: &str) -> bool {
    let last_part = name.trim_end_matches('.').rsplit('.').next();
    last_part.is_some_and(|part| {
        part.starts_with("0x") || part.chars().all(|character| character.is_ascii_digit())
    })
}

fn number_in_brackets(host: &str) -> Option<&str> {
    host.strip_prefix('[')?.strip_suffix(']')
}

fn is_a_host(host: &str) -> bool {
    if let Some(number) = number_in_brackets(host) {
        return number
            .parse::<Ipv6Addr>()
            .is_ok_and(|address| address.to_string() == number);
    }
    if is_read_as_a_number(host) {
        return host.parse::<Ipv4Addr>().is_ok();
    }
    !host.is_empty() && host.chars().all(is_of_a_name)
}

fn host_and_port_of(authority: &str) -> (&str, Option<&str>) {
    match authority.rsplit_once(':') {
        Some((host, port)) if !port.contains(']') => (host, Some(port)),
        Some(_) | None => (authority, None),
    }
}

fn is_an_origin(text: &str, hosts_of_this_computer: &[&str]) -> bool {
    let Some((scheme, authority)) = text.split_once("://") else {
        return false;
    };
    let (host, port) = host_and_port_of(authority);
    SCHEMES_WITH_THEIR_PORTS
        .into_iter()
        .filter(|(known, _)| *known == scheme)
        .any(|(known, port_of_the_scheme)| {
            is_a_host(host)
                && (known == "https" || hosts_of_this_computer.contains(&host))
                && port.is_none_or(|port| is_a_port_that_is_written(port, port_of_the_scheme))
        })
}

#[must_use]
pub fn is_an_address_of_a_server(text: &str) -> bool {
    is_an_origin(text, &HOSTS_OF_A_SERVER_ON_THIS_COMPUTER)
}

#[must_use]
pub fn is_an_origin_of_a_page(text: &str) -> bool {
    is_an_origin(text, &HOSTS_OF_A_PAGE_ON_THIS_COMPUTER)
}

fn host_as_a_browser_writes_it(host: &str) -> Option<String> {
    let host = match number_in_brackets(host) {
        Some(number) => format!("[{}]", number.parse::<Ipv6Addr>().ok()?),
        None => host.to_ascii_lowercase(),
    };
    is_a_host(&host).then_some(host)
}

fn port_in(written: &str) -> Option<u16> {
    written
        .chars()
        .all(|character| character.is_ascii_digit())
        .then(|| written.parse().ok())
        .flatten()
}

fn site_of(address: &str) -> Option<Site> {
    let address = address.trim_matches(' ');
    if address.contains(|character: char| character.is_ascii_control()) {
        return None;
    }
    let (written, rest) = address.split_once("://")?;
    let (scheme, port_of_the_scheme) = SCHEMES_WITH_THEIR_PORTS
        .into_iter()
        .find(|(known, _)| known.eq_ignore_ascii_case(written))?;
    let authority = rest.split(MARKS_THAT_END_THE_HOST_AND_THE_PORT).next()?;
    let after_the_person = authority
        .rsplit_once('@')
        .map_or(authority, |(_person, after)| after);
    let (host, port) = host_and_port_of(after_the_person);
    Some(Site {
        scheme,
        host: host_as_a_browser_writes_it(host)?,
        port: match port {
            None | Some("") => port_of_the_scheme,
            Some(port) => port_in(port)?,
        },
    })
}

fn is_the_host_or_under_it(host: &str, of_the_login: &str) -> bool {
    host == of_the_login
        || host
            .strip_suffix(of_the_login)
            .is_some_and(|before| before.ends_with('.'))
}

#[must_use]
pub fn a_login_of_the_address_fits(address: &str, page: &str) -> bool {
    let sites = (site_of(address), site_of(page));
    let (Some(of_the_login), Some(of_the_page)) = sites else {
        return false;
    };
    is_an_origin_of_a_page(page)
        && of_the_login.scheme == of_the_page.scheme
        && of_the_login.port == of_the_page.port
        && is_the_host_or_under_it(&of_the_page.host, &of_the_login.host)
}
