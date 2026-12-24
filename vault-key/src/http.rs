use std::fmt;
use std::io::{self, BufRead, Read, Write};
use std::num::ParseIntError;

const MOST_BYTES_OF_A_HEAD: u64 = 64 * 1024;
const MOST_HEADERS: usize = 128;
const BYTES_OF_ONE_READ: usize = 16 * 1024;

#[derive(Debug)]
pub enum Failure {
    NotRead(io::Error),
    NotWritten(io::Error),
    NotAHead(httparse::Error),
    HeadCutShort,
    LengthNotANumber(ParseIntError),
    SizeOfAChunkNotANumber(ParseIntError),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotRead(cause) => write!(formatter, "연결에서 읽지 못했습니다: {cause}"),
            Self::NotWritten(cause) => write!(formatter, "연결에 쓰지 못했습니다: {cause}"),
            Self::NotAHead(cause) => write!(formatter, "HTTP 머리말이 아닙니다: {cause}"),
            Self::HeadCutShort => formatter.write_str("HTTP 머리말이 끝나기 전에 끊겼습니다"),
            Self::LengthNotANumber(cause) => {
                write!(formatter, "content-length 가 숫자가 아닙니다: {cause}")
            }
            Self::SizeOfAChunkNotANumber(cause) => {
                write!(formatter, "청크의 크기가 숫자가 아닙니다: {cause}")
            }
        }
    }
}

#[derive(Clone, Debug)]
pub struct Head {
    pub method: String,
    pub target: String,
    pub headers: Vec<(String, String)>,
}

#[derive(Debug)]
pub struct HeadOfAnAnswer {
    pub status: u16,
    pub headers: Vec<(String, String)>,
}

#[must_use]
pub fn values_of(headers: &[(String, String)], name: &str) -> Vec<String> {
    headers
        .iter()
        .filter(|(header, _)| header == name)
        .map(|(_, value)| value.clone())
        .collect()
}

pub fn length_in(headers: &[(String, String)]) -> Result<Option<u64>, Failure> {
    values_of(headers, "content-length")
        .first()
        .map(|length| length.trim().parse().map_err(Failure::LengthNotANumber))
        .transpose()
}

fn bytes_of_a_head(reader: &mut impl BufRead) -> Result<Vec<u8>, Failure> {
    let mut head = Vec::new();
    let mut limited = reader.take(MOST_BYTES_OF_A_HEAD);
    loop {
        let before = head.len();
        limited
            .read_until(b'\n', &mut head)
            .map_err(Failure::NotRead)?;
        let line = head.get(before..).unwrap_or_default();
        if line == b"\r\n" || line == b"\n" {
            return Ok(head);
        }
        if line.is_empty() {
            return Err(Failure::HeadCutShort);
        }
    }
}

fn headers_of(parsed: &[httparse::Header<'_>]) -> Vec<(String, String)> {
    parsed
        .iter()
        .map(|header| {
            (
                header.name.to_ascii_lowercase(),
                String::from_utf8_lossy(header.value).trim().to_owned(),
            )
        })
        .collect()
}

pub fn read_head(reader: &mut impl BufRead) -> Result<Head, Failure> {
    let bytes = bytes_of_a_head(reader)?;
    let mut headers = [httparse::EMPTY_HEADER; MOST_HEADERS];
    let mut request = httparse::Request::new(&mut headers);
    let parsed = request.parse(&bytes).map_err(Failure::NotAHead)?;
    match (parsed, request.method, request.path) {
        (httparse::Status::Complete(_), Some(method), Some(target)) => Ok(Head {
            method: method.to_owned(),
            target: target.to_owned(),
            headers: headers_of(request.headers),
        }),
        (httparse::Status::Complete(_) | httparse::Status::Partial, _, _) => {
            Err(Failure::HeadCutShort)
        }
    }
}

pub fn read_head_of_an_answer(reader: &mut impl BufRead) -> Result<HeadOfAnAnswer, Failure> {
    let bytes = bytes_of_a_head(reader)?;
    let mut headers = [httparse::EMPTY_HEADER; MOST_HEADERS];
    let mut answer = httparse::Response::new(&mut headers);
    let parsed = answer.parse(&bytes).map_err(Failure::NotAHead)?;
    match (parsed, answer.code) {
        (httparse::Status::Complete(_), Some(status)) => Ok(HeadOfAnAnswer {
            status,
            headers: headers_of(answer.headers),
        }),
        (httparse::Status::Complete(_) | httparse::Status::Partial, _) => {
            Err(Failure::HeadCutShort)
        }
    }
}

pub fn write_head(
    writer: &mut impl Write,
    first_line: &str,
    headers: &[(String, String)],
) -> Result<(), Failure> {
    let mut head = format!("{first_line}\r\n");
    for (name, value) in headers {
        head.push_str(name);
        head.push_str(": ");
        head.push_str(value);
        head.push_str("\r\n");
    }
    head.push_str("\r\n");
    writer
        .write_all(head.as_bytes())
        .map_err(Failure::NotWritten)
}

pub fn write_an_answer_of_its_own(
    writer: &mut impl Write,
    status: u16,
    text: &str,
) -> Result<(), Failure> {
    write_an_answer_with_headers(writer, (status, &[]), text)
}

pub fn write_an_answer_with_headers(
    writer: &mut impl Write,
    status_and_headers: (u16, &[(String, String)]),
    text: &str,
) -> Result<(), Failure> {
    let (status, more) = status_and_headers;
    let mut headers = vec![
        (
            String::from("content-type"),
            String::from("text/plain; charset=utf-8"),
        ),
        (String::from("content-length"), text.len().to_string()),
        (String::from("connection"), String::from("close")),
    ];
    headers.extend_from_slice(more);
    write_head(writer, &format!("HTTP/1.1 {status} vault-key"), &headers)?;
    writer
        .write_all(text.as_bytes())
        .map_err(Failure::NotWritten)?;
    writer.flush().map_err(Failure::NotWritten)
}

pub fn copy_in_chunks(body: &mut impl Read, writer: &mut impl Write) -> Result<(), Failure> {
    let mut part = vec![0_u8; BYTES_OF_ONE_READ];
    loop {
        let count = body.read(&mut part).map_err(Failure::NotRead)?;
        let read = part.get(..count).unwrap_or_default();
        if read.is_empty() {
            writer
                .write_all(b"0\r\n\r\n")
                .map_err(Failure::NotWritten)?;
            return writer.flush().map_err(Failure::NotWritten);
        }
        writer
            .write_all(format!("{count:x}\r\n").as_bytes())
            .map_err(Failure::NotWritten)?;
        writer.write_all(read).map_err(Failure::NotWritten)?;
        writer.write_all(b"\r\n").map_err(Failure::NotWritten)?;
        writer.flush().map_err(Failure::NotWritten)?;
    }
}

pub struct BodyInChunks<Source> {
    source: Source,
    left_of_the_chunk: u64,
    ended: bool,
}

impl<Source: BufRead> BodyInChunks<Source> {
    pub fn new(source: Source) -> Self {
        Self {
            source,
            left_of_the_chunk: 0,
            ended: false,
        }
    }

    fn size_of_the_next_chunk(&mut self) -> Result<u64, Failure> {
        let mut line = String::new();
        self.source.read_line(&mut line).map_err(Failure::NotRead)?;
        if line.trim().is_empty() {
            line.clear();
            self.source.read_line(&mut line).map_err(Failure::NotRead)?;
        }
        let size = line.split(';').next().unwrap_or_default().trim();
        u64::from_str_radix(size, 16).map_err(Failure::SizeOfAChunkNotANumber)
    }
}

impl<Source: BufRead> Read for BodyInChunks<Source> {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        if self.ended {
            return Ok(0);
        }
        if self.left_of_the_chunk == 0 {
            self.left_of_the_chunk = self.size_of_the_next_chunk().map_err(|failure| {
                io::Error::new(io::ErrorKind::InvalidData, failure.to_string())
            })?;
            if self.left_of_the_chunk == 0 {
                self.ended = true;
                return Ok(0);
            }
        }
        let count = (&mut self.source)
            .take(self.left_of_the_chunk)
            .read(buffer)?;
        self.left_of_the_chunk -= u64::try_from(count).map_err(io::Error::other)?;
        Ok(count)
    }
}
