use zeroize::Zeroizing;

const LETTERS: &str = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const LETTERS_OF_A_KEY: usize = 32;
const LETTERS_OF_A_GROUP: usize = 4;
const BITS_OF_A_LETTER: u32 = 5;
const ONE_LETTER: u64 = 0b1_1111;
const LETTERS_OF_FIVE_BYTES: usize = 8;
const PLACES_FROM_THE_FIRST_LETTER: [u32; LETTERS_OF_FIVE_BYTES] = [7, 6, 5, 4, 3, 2, 1, 0];
const UNUSED_BYTES_BEFORE_THE_FIVE: usize = 3;
pub const RECOVERY_KEY_BYTES: usize = 20;

fn separates_letters(character: char) -> bool {
    matches!(character, '-' | ' ' | '\t' | '\n' | '\r')
}

fn value_of(typed: char) -> Option<u8> {
    let letter = match typed.to_ascii_uppercase() {
        'O' => '0',
        'I' | 'L' => '1',
        letter => letter,
    };
    (0..)
        .zip(LETTERS.chars())
        .find(|(_value, of_the_alphabet)| *of_the_alphabet == letter)
        .map(|(value, _letter)| value)
}

fn five_bytes_of(values: [u8; LETTERS_OF_FIVE_BYTES]) -> Vec<u8> {
    let bits = values.into_iter().fold(0_u64, |bits, value| {
        (bits << BITS_OF_A_LETTER) | u64::from(value)
    });
    bits.to_be_bytes()
        .into_iter()
        .skip(UNUSED_BYTES_BEFORE_THE_FIVE)
        .collect()
}

#[must_use]
pub fn bytes_of(typed: &str) -> Option<Zeroizing<Vec<u8>>> {
    let values: Zeroizing<Vec<u8>> = typed
        .chars()
        .filter(|character| !separates_letters(*character))
        .map(value_of)
        .collect::<Option<Vec<u8>>>()
        .map(Zeroizing::new)?;
    if values.len() != LETTERS_OF_A_KEY {
        return None;
    }
    let (groups, _rest) = values.as_chunks::<LETTERS_OF_FIVE_BYTES>();
    Some(Zeroizing::new(
        groups.iter().copied().flat_map(five_bytes_of).collect(),
    ))
}

fn letter_of(value: u64) -> Option<char> {
    (0..)
        .zip(LETTERS.chars())
        .find(|(of_the_alphabet, _letter)| *of_the_alphabet == value)
        .map(|(_value, letter)| letter)
}

fn letters_of_five_bytes(bytes: [u8; 5]) -> impl Iterator<Item = char> {
    let bits = bytes
        .into_iter()
        .fold(0_u64, |bits, byte| (bits << u8::BITS) | u64::from(byte));
    PLACES_FROM_THE_FIRST_LETTER
        .into_iter()
        .filter_map(move |place| letter_of((bits >> (place * BITS_OF_A_LETTER)) & ONE_LETTER))
}

#[must_use]
pub fn text_of(key: &[u8; RECOVERY_KEY_BYTES]) -> Zeroizing<String> {
    let (fives, _rest) = key.as_chunks::<5>();
    let letters: Zeroizing<Vec<char>> = Zeroizing::new(
        fives
            .iter()
            .copied()
            .flat_map(letters_of_five_bytes)
            .collect(),
    );
    let groups: Zeroizing<Vec<String>> = Zeroizing::new(
        letters
            .chunks(LETTERS_OF_A_GROUP)
            .map(|group| group.iter().collect())
            .collect(),
    );
    Zeroizing::new(groups.join("-"))
}

#[cfg(test)]
mod tests {
    use super::{bytes_of, text_of};

    const KEY: &str = "0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ";
    const BYTES_OF_THE_KEY: [u8; 20] = [
        0x00, 0x44, 0x32, 0x14, 0xc7, 0x42, 0x54, 0xb6, 0x35, 0xcf, 0x84, 0x65, 0x3a, 0x56, 0xd7,
        0xc6, 0x75, 0xbe, 0x77, 0xdf,
    ];

    fn read(typed: &str) -> Option<Vec<u8>> {
        bytes_of(typed).map(|bytes| bytes.to_vec())
    }

    #[test]
    fn each_letter_gives_its_five_bits() {
        assert_eq!(read(KEY).unwrap(), BYTES_OF_THE_KEY);
    }

    #[test]
    fn a_key_is_written_as_eight_groups_of_four_letters_the_first_bit_first() {
        assert_eq!(text_of(&BYTES_OF_THE_KEY).as_str(), KEY);
    }

    #[test]
    fn lower_case_and_other_separators_give_the_same_key() {
        for typed in [
            KEY.to_lowercase(),
            KEY.replace('-', ""),
            KEY.replace('-', " "),
            format!("\t{KEY}\r\n"),
            KEY.replacen('-', "\t\r\n", 1),
            KEY.replacen("01", "0 -1", 1),
        ] {
            assert_eq!(read(&typed).unwrap(), BYTES_OF_THE_KEY, "{typed:?}");
        }
    }

    #[test]
    fn letters_that_look_like_a_digit_are_read_as_it() {
        for (typed, digit) in [
            ("O", "0"),
            ("o", "0"),
            ("I", "1"),
            ("i", "1"),
            ("L", "1"),
            ("l", "1"),
        ] {
            assert_eq!(
                read(&typed.repeat(32)).unwrap(),
                read(&digit.repeat(32)).unwrap(),
                "{typed}"
            );
        }
    }

    #[test]
    fn a_text_of_another_length_or_with_another_letter_is_no_key() {
        for typed in [
            "",
            "correct horse battery",
            KEY.strip_prefix('0').unwrap(),
            &format!("{KEY}0"),
            &KEY.replace('Z', "U"),
        ] {
            assert_eq!(read(typed), None, "{typed:?}");
        }
    }
}
