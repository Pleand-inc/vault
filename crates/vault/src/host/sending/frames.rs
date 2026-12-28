use std::fmt;
use std::io::{self, Read};

const BYTES_OF_A_LENGTH: u64 = 4;
const LONGEST_FRAME: u32 = 700 << 10;

#[derive(Debug)]
pub enum Failure {
    TooLong(usize),
    TooLongToTake(u32),
    Cut,
    Broken(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooLong(length) => write!(
                formatter,
                "프레임이 너무 커요: {length}바이트 (최대 {LONGEST_FRAME})"
            ),
            Self::TooLongToTake(length) => write!(
                formatter,
                "프레임이 너무 커요: {length}바이트 (최대 {LONGEST_FRAME})"
            ),
            Self::Cut => formatter.write_str("상대 기기가 내용을 다 보내지 않고 연결을 끊었어요"),
            Self::Broken(cause) => write!(formatter, "연결이 끊겼어요 ({cause})"),
        }
    }
}

pub fn framed(content: &[u8]) -> Result<Vec<u8>, Failure> {
    let length = u32::try_from(content.len())
        .ok()
        .filter(|length| *length <= LONGEST_FRAME)
        .ok_or(Failure::TooLong(content.len()))?;
    let mut frame = length.to_be_bytes().to_vec();
    frame.extend_from_slice(content);
    Ok(frame)
}

fn at_most(length: u64, input: &mut impl Read) -> Result<Vec<u8>, Failure> {
    let mut bytes = Vec::new();
    input
        .take(length)
        .read_to_end(&mut bytes)
        .map_err(Failure::Broken)?;
    Ok(bytes)
}

pub fn next_content(input: &mut impl Read) -> Result<Option<Vec<u8>>, Failure> {
    let length = match at_most(BYTES_OF_A_LENGTH, input)?.as_slice() {
        [] => return Ok(None),
        [first, second, third, fourth] => u32::from_be_bytes([*first, *second, *third, *fourth]),
        _ => return Err(Failure::Cut),
    };
    if length > LONGEST_FRAME {
        return Err(Failure::TooLongToTake(length));
    }
    let content = at_most(u64::from(length), input)?;
    if u32::try_from(content.len()) == Ok(length) {
        Ok(Some(content))
    } else {
        Err(Failure::Cut)
    }
}

#[cfg(test)]
mod tests {
    use super::{framed, next_content, Failure};

    #[test]
    fn a_frame_gives_back_its_content_and_the_input_ends_after_it() {
        for content in [vec![], b"hello".to_vec(), vec![7; 716_800]] {
            let frame = framed(&content).unwrap();
            let mut input = frame.as_slice();

            assert_eq!(next_content(&mut input).unwrap(), Some(content));
            assert_eq!(next_content(&mut input).unwrap(), None);
        }
    }

    #[test]
    fn the_length_stands_first_with_its_highest_byte_first() {
        assert_eq!(framed(&[9; 258]).unwrap()[..5], [0, 0, 1, 2, 9]);
    }

    #[test]
    fn a_content_that_is_too_long_is_neither_framed_nor_read() {
        assert!(matches!(
            framed(&vec![7; 716_801]),
            Err(Failure::TooLong(716_801))
        ));
        let mut input = [0, 0x0a, 0xf0, 0x01, 7].as_slice();

        assert!(matches!(
            next_content(&mut input),
            Err(Failure::TooLongToTake(716_801))
        ));
        assert_eq!(input, [7]);
    }

    #[test]
    fn a_frame_that_ends_within_its_length_or_its_content_is_cut() {
        for part in [[0, 0].as_slice(), &[0, 0, 0, 2], &[0, 0, 0, 2, 7]] {
            assert!(matches!(next_content(&mut &*part), Err(Failure::Cut)));
        }
    }
}
