use crate::escapes::{bytes_behind_the_escapes, escaped, hex_of};
use hmac::{Hmac, KeyInit, Mac};
use sha2::{Digest, Sha256};
use std::fmt;
use std::time::SystemTime;
use time::macros::format_description;
use time::OffsetDateTime;
use zeroize::Zeroizing;

const ALGORITHM: &str = "AWS4-HMAC-SHA256";
const END_OF_SCOPE: &str = "aws4_request";
const SERVICE: &str = "s3";
pub const HEADER_OF_THE_BODY_HASH: &str = "x-amz-content-sha256";
pub const HEADER_OF_THE_TIME: &str = "x-amz-date";

#[derive(Debug)]
pub enum Failure {
    TimeNotWritten(time::error::Format),
    KeyNotTaken(hmac::digest::InvalidLength),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TimeNotWritten(cause) => {
                write!(formatter, "서명에 넣을 시각을 쓰지 못했습니다: {cause}")
            }
            Self::KeyNotTaken(cause) => write!(formatter, "서명 키를 쓰지 못했습니다: {cause}"),
        }
    }
}

pub struct Signer {
    pub access_key_id: String,
    pub secret: Zeroizing<String>,
    pub region: String,
}

pub struct Unsigned {
    pub method: String,
    pub host: String,
    pub path: String,
    pub query: String,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

struct Moment {
    day: String,
    second: String,
}

fn moment_of(time: SystemTime) -> Result<Moment, Failure> {
    let time = OffsetDateTime::from(time);
    let day = time
        .format(format_description!("[year][month][day]"))
        .map_err(Failure::TimeNotWritten)?;
    let clock = time
        .format(format_description!("[hour][minute][second]"))
        .map_err(Failure::TimeNotWritten)?;
    Ok(Moment {
        second: format!("{day}T{clock}Z"),
        day,
    })
}

#[must_use]
pub fn sha256_in_hex(bytes: &[u8]) -> String {
    hex_of(&Sha256::digest(bytes))
}

fn mac_of(key: &[u8], text: &str) -> Result<Zeroizing<Vec<u8>>, Failure> {
    let mut mac = Hmac::<Sha256>::new_from_slice(key).map_err(Failure::KeyNotTaken)?;
    mac.update(text.as_bytes());
    Ok(Zeroizing::new(mac.finalize().into_bytes().to_vec()))
}

fn canonical_path(path: &str) -> String {
    path.split('/')
        .map(|segment| escaped(&bytes_behind_the_escapes(segment)))
        .collect::<Vec<_>>()
        .join("/")
}

fn canonical_part_of_a_query(part: &str) -> String {
    escaped(&bytes_behind_the_escapes(&part.replace('+', " ")))
}

fn canonical_query(query: &str) -> String {
    let mut pairs: Vec<(String, String)> = query
        .split('&')
        .filter(|pair| !pair.is_empty())
        .map(|pair| pair.split_once('=').unwrap_or((pair, "")))
        .map(|(name, value)| {
            (
                canonical_part_of_a_query(name),
                canonical_part_of_a_query(value),
            )
        })
        .collect();
    pairs.sort();
    pairs
        .iter()
        .map(|(name, value)| format!("{name}={value}"))
        .collect::<Vec<_>>()
        .join("&")
}

fn canonical_value(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn headers_to_sign(request: &Unsigned, second: &str) -> Vec<(String, String)> {
    let mut headers: Vec<(String, String)> = request
        .headers
        .iter()
        .map(|(name, value)| (name.to_ascii_lowercase(), canonical_value(value)))
        .collect();
    headers.push((String::from("host"), request.host.clone()));
    headers.push((
        String::from(HEADER_OF_THE_BODY_HASH),
        sha256_in_hex(&request.body),
    ));
    headers.push((String::from(HEADER_OF_THE_TIME), second.to_owned()));
    headers.sort_by(|one, other| one.0.cmp(&other.0));
    headers
}

fn names_of(headers: &[(String, String)]) -> String {
    let mut names: Vec<&str> = headers.iter().map(|(name, _)| name.as_str()).collect();
    names.dedup();
    names.join(";")
}

fn canonical_headers(headers: &[(String, String)]) -> String {
    let mut lines: Vec<(String, String)> = Vec::new();
    for (name, value) in headers {
        match lines.last_mut() {
            Some((last_name, values)) if last_name == name => {
                values.push(',');
                values.push_str(value);
            }
            Some(_) | None => lines.push((name.clone(), value.clone())),
        }
    }
    lines
        .iter()
        .fold(String::new(), |mut text, (name, values)| {
            text.push_str(name);
            text.push(':');
            text.push_str(values);
            text.push('\n');
            text
        })
}

fn canonical_request(request: &Unsigned, headers: &[(String, String)]) -> String {
    [
        request.method.as_str(),
        &canonical_path(&request.path),
        &canonical_query(&request.query),
        &canonical_headers(headers),
        &names_of(headers),
        &sha256_in_hex(&request.body),
    ]
    .join("\n")
}

fn signature_of(text: &str, signer: &Signer, day: &str) -> Result<String, Failure> {
    let first_key = Zeroizing::new(format!("AWS4{}", signer.secret.as_str()));
    let of_the_day = mac_of(first_key.as_bytes(), day)?;
    let of_the_region = mac_of(&of_the_day, &signer.region)?;
    let of_the_service = mac_of(&of_the_region, SERVICE)?;
    let signing_key = mac_of(&of_the_service, END_OF_SCOPE)?;
    Ok(hex_of(&mac_of(&signing_key, text)?))
}

pub fn signed_headers(
    request: &Unsigned,
    signer: &Signer,
    time: SystemTime,
) -> Result<Vec<(String, String)>, Failure> {
    let moment = moment_of(time)?;
    let headers = headers_to_sign(request, &moment.second);
    let scope = format!("{}/{}/{SERVICE}/{END_OF_SCOPE}", moment.day, signer.region);
    let text_to_sign = [
        ALGORITHM,
        &moment.second,
        &scope,
        &sha256_in_hex(canonical_request(request, &headers).as_bytes()),
    ]
    .join("\n");
    let authorization = format!(
        "{ALGORITHM} Credential={}/{scope},SignedHeaders={},Signature={}",
        signer.access_key_id,
        names_of(&headers),
        signature_of(&text_to_sign, signer, &moment.day)?
    );
    Ok(vec![
        (String::from("authorization"), authorization),
        (
            String::from(HEADER_OF_THE_BODY_HASH),
            sha256_in_hex(&request.body),
        ),
        (String::from(HEADER_OF_THE_TIME), moment.second),
    ])
}
