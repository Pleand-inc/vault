use super::failure::Failure;
use super::new_recovery_key::NewRecoveryKey;
use super::session::{is_a_wrong_secret, Session, PROMPT_FOR_A_RECOVERY_KEY, TRIES};
use std::fs;
use std::path::PathBuf;
use vault_file::changing::{
    new_vault, with_a_new_recovery_key, with_password, with_the_password_of,
    with_the_recovery_key_of, NewVault, FEWEST_CHARACTERS_OF_A_PASSWORD,
};
use vault_file::form::Vault;
use vault_file::opening::key_from_recovery_key;
use vault_file::stored::{self, bytes_in, vault_in};
use vault_file::unlocking::VaultKey;
use zeroize::Zeroizing;

const LABEL_OF_A_NEW_PASSWORD: &str = "새 마스터 비밀번호";
const GROUPS_OF_A_KEY: usize = 8;
const LENGTH_OF_A_GROUP_AND_ITS_HYPHEN: usize = 5;
const LENGTH_OF_A_KEY: usize = GROUPS_OF_A_KEY * LENGTH_OF_A_GROUP_AND_ITS_HYPHEN - 1;

fn write_a_new_vault(session: &Session, vault: &Vault) -> Result<(), Failure> {
    session.holding_the_lock(|| {
        let there = bytes_in(&session.file).map_err(|cause| {
            Failure::Stored(stored::Failure::NotRead(cause), session.file.clone())
        })?;
        if there.is_some() {
            return Err(Failure::VaultCameMeanwhile);
        }
        session.write(vault)
    })
}

pub fn init(session: &mut Session) -> Result<(), Failure> {
    let there =
        vault_in(&session.file).map_err(|cause| Failure::Stored(cause, session.file.clone()))?;
    if there.is_some() {
        return Err(Failure::VaultIsThere(session.file.clone()));
    }
    session
        .terminal
        .say(&format!("새 금고를 만듭니다: {}", session.file.display()));
    let password = session.new_master_password(&format!(
        "마스터 비밀번호 ({FEWEST_CHARACTERS_OF_A_PASSWORD}자 이상)"
    ))?;
    let NewVault {
        vault,
        recovery_key,
        key: _,
    } = new_vault(&password).map_err(Failure::Changing)?;
    let new = NewRecoveryKey {
        key: recovery_key,
        vault,
        title: "복구 키",
    };
    new.give(session, |session| write_a_new_vault(session, &new.vault))?;
    session
        .terminal
        .say("금고를 만들었습니다. vault login add <이름> 으로 항목을 추가하세요.");
    Ok(())
}

pub fn change_the_password(session: &mut Session) -> Result<(), Failure> {
    let unlocked = session.unlock()?;
    let password = session.new_master_password(LABEL_OF_A_NEW_PASSWORD)?;
    let had_a_password = unlocked.vault.has_a_master_password();
    let changed =
        with_password(unlocked.vault, &unlocked.key, &password).map_err(Failure::Changing)?;
    session.save_the_secrets(&changed, with_the_password_of)?;
    session.terminal.say(if had_a_password {
        "마스터 비밀번호를 바꿨습니다. 이 파일의 옛 사본(백업)은 옛 비밀번호로 계속 열리니 지우세요."
    } else {
        "마스터 비밀번호를 만들었습니다."
    });
    Ok(())
}

pub fn change_the_recovery_key(session: &mut Session) -> Result<(), Failure> {
    let unlocked = session.unlock()?;
    let (vault, key) =
        with_a_new_recovery_key(unlocked.vault, &unlocked.key).map_err(Failure::Changing)?;
    let new = NewRecoveryKey {
        key,
        vault,
        title: "새 복구 키 (이전 복구 키는 무효가 됩니다)",
    };
    new.give(session, |session| {
        session.save_the_secrets(&new.vault, with_the_recovery_key_of)
    })?;
    session.terminal.say("복구 키를 새로 발급했습니다.");
    Ok(())
}

fn is_a_recovery_key(text: &[u8]) -> bool {
    text.split(|byte| *byte == b'-')
        .all(|group| group.len() + 1 == LENGTH_OF_A_GROUP_AND_ITS_HYPHEN)
        && text
            .iter()
            .all(|byte| byte.is_ascii_alphanumeric() || *byte == b'-')
}

fn first_recovery_key_in(bytes: &[u8]) -> Option<Zeroizing<String>> {
    bytes
        .windows(LENGTH_OF_A_KEY)
        .find(|text| is_a_recovery_key(text))
        .map(|text| Zeroizing::new(text.iter().copied().map(char::from).collect()))
}

fn key_by_the_file(
    session: &mut Session,
    vault: &Vault,
    written: &str,
) -> Result<VaultKey, Failure> {
    let path = PathBuf::from(written);
    let bytes = fs::read(&path)
        .map(Zeroizing::new)
        .map_err(|cause| Failure::FileOfAKeyNotRead(path.clone(), cause))?;
    let recovery_key =
        first_recovery_key_in(&bytes).ok_or_else(|| Failure::NoKeyInTheFile(path.clone()))?;
    let key = key_from_recovery_key(vault, &recovery_key)
        .map_err(|_opens_nothing| Failure::KeyOfTheFileOpensNothing(path))?;
    session
        .terminal
        .say(&format!("복구 키 파일을 확인했습니다: {written}"));
    Ok(key)
}

fn key_by_what_is_typed(session: &mut Session, vault: &Vault) -> Result<VaultKey, Failure> {
    for _ in 1..TRIES {
        let typed = session.ask_for_a_secret(PROMPT_FOR_A_RECOVERY_KEY)?;
        match key_from_recovery_key(vault, &typed) {
            Ok(key) => return Ok(key),
            Err(cause) if is_a_wrong_secret(&cause) => session.say_what_is_wrong(&cause),
            Err(cause) => return Err(Failure::Opening(cause)),
        }
    }
    let typed = session.ask_for_a_secret(PROMPT_FOR_A_RECOVERY_KEY)?;
    key_from_recovery_key(vault, &typed).map_err(Failure::Opening)
}

pub fn recover(session: &mut Session, key_file: Option<&str>) -> Result<(), Failure> {
    let vault = session.vault()?;
    let key = match key_file {
        Some(written) => key_by_the_file(session, &vault, written)?,
        None => key_by_what_is_typed(session, &vault)?,
    };
    let password = session.new_master_password(LABEL_OF_A_NEW_PASSWORD)?;
    let vault = with_password(vault, &key, &password).map_err(Failure::Changing)?;
    let (vault, recovery_key) = with_a_new_recovery_key(vault, &key).map_err(Failure::Changing)?;
    let new = NewRecoveryKey {
        key: recovery_key,
        vault,
        title: "새 복구 키 (입력하신 복구 키는 폐기됩니다)",
    };
    new.give(session, |session| {
        session.save_the_secrets(&new.vault, |changed, latest| {
            with_the_recovery_key_of(changed, with_the_password_of(changed, latest))
        })
    })?;
    session
        .terminal
        .say("새 마스터 비밀번호와 새 복구 키를 적용했습니다.");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::first_recovery_key_in;

    const KEY: &str = "ABCD-EFGH-JKMN-PQRS-TVWX-YZ01-2345-6789";

    #[test]
    fn the_first_eight_groups_with_hyphens_between_them_are_the_key_of_a_file() {
        for text in [
            KEY.to_owned(),
            KEY.to_lowercase(),
            format!("복구 키\r\n{KEY}\r\nZZZZ{KEY}"),
            format!("key:{KEY}."),
        ] {
            let key = first_recovery_key_in(text.as_bytes()).unwrap();
            assert_eq!(key.to_uppercase(), KEY, "{text}");
        }
    }

    #[test]
    fn a_text_of_another_form_holds_no_key() {
        for text in [
            String::new(),
            KEY.replace('-', ""),
            KEY.replace('-', " "),
            KEY.replace("ABCD", "ABC"),
            KEY.replace("-6789", ""),
            KEY.replace("ABCD-E", "ABC-DE"),
            KEY.replace('A', "_"),
        ] {
            assert!(first_recovery_key_in(text.as_bytes()).is_none(), "{text}");
        }
    }
}
