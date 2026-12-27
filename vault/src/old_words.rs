const LINES: [(&str, &str); 9] = [
    ("init", "vault init 은 vault file init 으로 바뀌었습니다"),
    ("where", "vault where 는 vault file where 로 바뀌었습니다"),
    ("use", "vault use 는 vault file use 로 바뀌었습니다"),
    (
        "passwd",
        "vault passwd 는 vault master change 로 바뀌었습니다",
    ),
    (
        "recover",
        "vault recover 는 vault master recover 로 바뀌었습니다",
    ),
    (
        "recovery-key",
        "vault recovery-key 는 vault master recovery-key 로 바뀌었습니다",
    ),
    (
        "connect-chrome",
        "vault connect-chrome 은 vault chrome connect 로 바뀌었습니다",
    ),
    (
        "disconnect-chrome",
        "vault disconnect-chrome 은 vault chrome disconnect 로 바뀌었습니다",
    ),
    (
        "update-source",
        "vault update-source 는 vault update source 로 바뀌었습니다",
    ),
];

pub const LINE_OF_THE_OLD_CHECK: &str =
    "vault update --check 는 vault update check 로 바뀌었습니다";
pub const LINE_OF_THE_OLD_YES: &str =
    "vault update --yes 는 vault update install --yes 로 바뀌었습니다";

pub fn line_of(word: &str) -> Option<&'static str> {
    LINES
        .into_iter()
        .find(|(old, _line)| *old == word)
        .map(|(_old, line)| line)
}
