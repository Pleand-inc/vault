use hmac::{Hmac, KeyInit, Mac};
use sha1::Sha1;
use std::fmt;
use std::time::{SystemTime, SystemTimeError, UNIX_EPOCH};

pub const SECRET_BYTES: usize = 20;
const SECONDS_OF_A_STEP: u64 = 30;
const DIGITS: usize = 6;
const MODULUS_OF_THE_DIGITS: u32 = 1_000_000;
const BYTES_OF_THE_TRUNCATION: usize = 4;
const BITS_OF_A_LETTER: usize = 5;
const LETTERS_OF_A_GROUP: usize = 4;
const LETTERS_FROM_A: u8 = 26;

#[derive(Debug)]
pub enum Failure {
    SecretNotTaken(hmac::digest::InvalidLength),
    ClockBeforeTheEpoch(SystemTimeError),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::SecretNotTaken(cause) => {
                write!(formatter, "코드의 비밀값을 쓰지 못했습니다: {cause}")
            }
            Self::ClockBeforeTheEpoch(cause) => {
                write!(
                    formatter,
                    "이 Mac 의 시계가 1970년보다 앞에 있습니다: {cause}"
                )
            }
        }
    }
}

#[must_use]
pub fn is_a_code(word: &str) -> bool {
    word.len() == DIGITS && word.bytes().all(|byte| byte.is_ascii_digit())
}

pub fn code_of_the_step(secret: &[u8], step: u64) -> Result<String, Failure> {
    let mut mac = Hmac::<Sha1>::new_from_slice(secret).map_err(Failure::SecretNotTaken)?;
    mac.update(&step.to_be_bytes());
    let hash: [u8; 20] = mac.finalize().into_bytes().into();
    let [.., last] = hash;
    let truncated = hash
        .iter()
        .skip(usize::from(last & 0x0f))
        .take(BYTES_OF_THE_TRUNCATION)
        .fold(0_u32, |value, byte| (value << 8) | u32::from(*byte))
        & 0x7fff_ffff;
    Ok(format!(
        "{:0width$}",
        truncated % MODULUS_OF_THE_DIGITS,
        width = DIGITS
    ))
}

pub fn step_at(time: SystemTime) -> Result<u64, Failure> {
    time.duration_since(UNIX_EPOCH)
        .map(|since| since.as_secs() / SECONDS_OF_A_STEP)
        .map_err(Failure::ClockBeforeTheEpoch)
}

fn letter_of(bits: &[u8]) -> char {
    let value =
        bits.iter().fold(0_u8, |value, bit| (value << 1) | bit) << (BITS_OF_A_LETTER - bits.len());
    if value < LETTERS_FROM_A {
        char::from(b'A' + value)
    } else {
        char::from(b'2' + value - LETTERS_FROM_A)
    }
}

#[must_use]
pub fn base32_of(bytes: &[u8]) -> String {
    let bits: Vec<u8> = bytes
        .iter()
        .flat_map(|byte| (0..8).rev().map(move |shift| (byte >> shift) & 1))
        .collect();
    bits.chunks(BITS_OF_A_LETTER).map(letter_of).collect()
}

#[must_use]
pub fn in_groups_of_four(letters: &str) -> String {
    let characters: Vec<char> = letters.chars().collect();
    characters
        .chunks(LETTERS_OF_A_GROUP)
        .map(|group| group.iter().collect::<String>())
        .collect::<Vec<String>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::{base32_of, code_of_the_step, in_groups_of_four, is_a_code, step_at};
    use std::time::{Duration, UNIX_EPOCH};

    const SECRET_OF_THE_RFCS: &[u8] = b"12345678901234567890";

    #[test]
    fn gives_the_codes_of_rfc_4226_for_the_counts_0_to_9() {
        let codes: Vec<String> = (0..10)
            .map(|count| code_of_the_step(SECRET_OF_THE_RFCS, count).unwrap())
            .collect();

        assert_eq!(
            codes,
            [
                "755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583",
                "399871", "520489"
            ]
        );
    }

    #[test]
    fn gives_the_six_last_digits_of_the_sha1_codes_of_rfc_6238() {
        let vectors = [
            (59, "287082"),
            (1_111_111_109, "081804"),
            (1_111_111_111, "050471"),
            (1_234_567_890, "005924"),
            (2_000_000_000, "279037"),
            (20_000_000_000, "353130"),
        ];

        for (seconds, code) in vectors {
            let step = step_at(UNIX_EPOCH + Duration::from_secs(seconds)).unwrap();
            assert_eq!(code_of_the_step(SECRET_OF_THE_RFCS, step).unwrap(), code);
        }
    }

    #[test]
    fn counts_steps_of_30_seconds_from_the_start_of_1970() {
        assert_eq!(step_at(UNIX_EPOCH + Duration::from_secs(29)).unwrap(), 0);
        assert_eq!(step_at(UNIX_EPOCH + Duration::from_secs(30)).unwrap(), 1);
        assert!(step_at(UNIX_EPOCH - Duration::from_secs(1)).is_err());
    }

    #[test]
    fn writes_the_secret_in_base32_without_padding() {
        assert_eq!(
            base32_of(SECRET_OF_THE_RFCS),
            "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
        );
        assert_eq!(base32_of(b"f"), "MY");
        assert_eq!(base32_of(b"foobar"), "MZXW6YTBOI");
    }

    #[test]
    fn writes_letters_in_groups_of_four() {
        assert_eq!(
            in_groups_of_four("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"),
            "GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ"
        );
    }

    #[test]
    fn takes_six_digits_as_a_code_and_nothing_else() {
        assert!(is_a_code("012345"));
        for word in ["12345", "1234567", "12345a", "", "１２３４５６"] {
            assert!(!is_a_code(word), "{word}");
        }
    }
}
