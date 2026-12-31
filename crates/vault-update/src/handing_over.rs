use crate::downloading::Downloaded;
use crate::manifest::LONGEST_ENVELOPE;
use std::fmt;
use std::fs::{self, File};
use std::io::{self, BufRead, Read, Write};
use std::path::Path;
use vault_file::access::{new_file, FOR_THE_USER_ALONE};

pub const WORDS_THAT_TAKE_THE_FILES: [&str; 2] = ["part", "update"];
pub const LINE_OF_THE_BEGINNING: &str = "관리자 권한으로 설치를 시작했습니다.";
pub const NAME_OF_THE_FILE_OF_BOTH: &str = "handed-over";
const MOST_DIGITS_OF_THE_COUNT: u64 = 5;
const END_OF_THE_COUNT: u8 = b'\n';

#[derive(Debug)]
pub enum Failure {
    NoCount,
    TooLong(usize),
    CutOff(io::Error),
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("표준 입력으로 업데이트 파일을 받지 못했습니다")?;
        match self {
            Self::NoCount => formatter.write_str(" (latest.json 의 길이가 없습니다)"),
            Self::TooLong(length) => write!(
                formatter,
                " (latest.json 의 길이가 {length}바이트로 적혀 있습니다. {LONGEST_ENVELOPE}바이트까지 받습니다)"
            ),
            Self::CutOff(cause) => write!(formatter, " ({cause})"),
        }
    }
}

pub fn both_in_one_file(downloaded: &Downloaded) -> io::Result<File> {
    let place = downloaded.folder.join(NAME_OF_THE_FILE_OF_BOTH);
    write_both(downloaded, &place)?;
    File::open(place)
}

fn write_both(downloaded: &Downloaded, place: &Path) -> io::Result<()> {
    let latest_json = fs::read(&downloaded.latest_json)?;
    let mut both = new_file(place, FOR_THE_USER_ALONE)?;
    writeln!(both, "{}", latest_json.len())?;
    both.write_all(&latest_json)?;
    io::copy(&mut File::open(&downloaded.file)?, &mut both).map(drop)
}

fn number_of(digits: &[u8]) -> Option<usize> {
    if !digits.iter().all(u8::is_ascii_digit) {
        return None;
    }
    str::from_utf8(digits).ok()?.parse().ok()
}

fn count_from(input: &mut dyn BufRead) -> Result<usize, Failure> {
    let mut line = Vec::new();
    input
        .take(MOST_DIGITS_OF_THE_COUNT + 1)
        .read_until(END_OF_THE_COUNT, &mut line)
        .map_err(Failure::CutOff)?;
    line.strip_suffix(&[END_OF_THE_COUNT])
        .and_then(number_of)
        .ok_or(Failure::NoCount)
}

pub fn latest_json_from(input: &mut dyn BufRead) -> Result<Vec<u8>, Failure> {
    let length = count_from(input)?;
    if length > LONGEST_ENVELOPE {
        return Err(Failure::TooLong(length));
    }
    let mut latest_json = vec![0; length];
    input
        .read_exact(&mut latest_json)
        .map_err(Failure::CutOff)?;
    Ok(latest_json)
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::{both_in_one_file, latest_json_from};
    use crate::downloading::Downloaded;
    use crate::folder_of_a_test::FolderOfATest;
    use std::fs;
    use std::io::{BufReader, Read};
    use std::os::unix::fs::PermissionsExt;

    #[test]
    fn the_two_files_are_read_as_they_were_written() {
        let folder = FolderOfATest::new();
        let downloaded = Downloaded {
            version: String::from("1.1.9"),
            name: String::from("vault.tar.gz"),
            file: folder.write("vault.tar.gz", "12\nthe file"),
            latest_json: folder.write("latest.json", "{\n}"),
            folder: folder.path.clone(),
        };

        let mut both = BufReader::new(both_in_one_file(&downloaded).unwrap());
        let latest_json = latest_json_from(&mut both).unwrap();
        let mut file = String::new();
        both.read_to_string(&mut file).unwrap();

        assert_eq!(latest_json, b"{\n}");
        assert_eq!(file, "12\nthe file");
        let place = folder.path.join("handed-over");
        let mode = fs::metadata(place).unwrap().permissions().mode();
        assert_eq!(mode & 0o7777, 0o600);
    }

    #[test]
    fn an_input_of_another_form_is_refused_with_what_is_wrong() {
        for (input, reason) in [
            ("", "길이가 없습니다"),
            ("\n{}", "길이가 없습니다"),
            ("{}\n", "길이가 없습니다"),
            ("+2\n{}", "길이가 없습니다"),
            ("2", "길이가 없습니다"),
            ("000002\n{}", "길이가 없습니다"),
            ("65537\n{}", "65537바이트"),
            ("3\n{}", "표준 입력으로 업데이트 파일을 받지 못했습니다"),
        ] {
            let said = latest_json_from(&mut input.as_bytes())
                .unwrap_err()
                .to_string();

            assert!(said.contains(reason), "{input:?}: {said}");
        }
    }

    #[test]
    fn the_longest_manifest_is_taken() {
        let input = ["65536\n", &" ".repeat(65_536), "the file"].concat();

        let latest_json = latest_json_from(&mut input.as_bytes()).unwrap();

        assert_eq!(latest_json.len(), 65_536);
    }
}
