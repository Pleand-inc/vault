use crate::connection::ConnectedAccount;
use crate::record::AccountOfALine;
use ::vault_file::further::Identifier;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Giver {
    TheMac,
    TheFirstAccount,
    AFurtherAccount(Identifier),
}

pub struct NeededKey {
    pub name: String,
    pub givers: Vec<Giver>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Due {
    pub giver: Giver,
    pub names: Vec<String>,
}

#[derive(Default)]
pub struct AskedInVain {
    asked: Vec<(Giver, String)>,
}

impl From<&ConnectedAccount> for Giver {
    fn from(account: &ConnectedAccount) -> Self {
        account
            .further
            .clone()
            .map_or(Self::TheFirstAccount, Self::AFurtherAccount)
    }
}

fn is_the_first(account: &ConnectedAccount) -> bool {
    account.further.is_none()
}

fn in_the_order_of_the_accounts(accounts: &[ConnectedAccount]) -> Vec<Giver> {
    let mut givers: Vec<Giver> = accounts.iter().map(Giver::from).collect();
    if !accounts.iter().any(is_the_first) {
        givers.push(Giver::TheMac);
    }
    givers
}

fn giver_of_a_line(line: &AccountOfALine, accounts: &[ConnectedAccount]) -> Option<Giver> {
    match line {
        AccountOfALine::First => Some(
            accounts
                .iter()
                .find(|account| is_the_first(account))
                .map_or(Giver::TheMac, Giver::from),
        ),
        AccountOfALine::Further { address } => accounts
            .iter()
            .filter(|account| !is_the_first(account))
            .find(|account| account.connection.account.as_ref() == Some(address))
            .map(Giver::from),
    }
}

#[must_use]
pub fn givers_in_order(
    accounts: &[ConnectedAccount],
    gave_the_last_time: Option<&AccountOfALine>,
) -> Vec<Giver> {
    let last = gave_the_last_time.and_then(|line| giver_of_a_line(line, accounts));
    let mut givers = in_the_order_of_the_accounts(accounts);
    givers.sort_by_key(|giver| Some(giver) != last.as_ref());
    givers
}

#[must_use]
pub fn accounts_in_order(
    mut accounts: Vec<ConnectedAccount>,
    gave_the_last_time: Option<&AccountOfALine>,
) -> Vec<ConnectedAccount> {
    let last = gave_the_last_time.and_then(|line| giver_of_a_line(line, &accounts));
    accounts.sort_by_key(|account| Some(Giver::from(account)) != last);
    accounts
}

impl AskedInVain {
    pub fn note(&mut self, giver: &Giver, name: &str) {
        self.asked.push((giver.clone(), name.to_owned()));
    }

    fn hold(&self, giver: &Giver, name: &str) -> bool {
        self.asked
            .iter()
            .any(|(asked, without)| asked == giver && without == name)
    }

    fn hold_one_for(&self, name: &str) -> bool {
        self.asked.iter().any(|(_, without)| without == name)
    }

    fn giver_that_is_due(&self, needed: &NeededKey) -> Option<Giver> {
        needed
            .givers
            .iter()
            .find(|giver| !self.hold(giver, &needed.name))
            .cloned()
    }

    #[must_use]
    pub fn leave_an_account_for(&self, needed: &NeededKey) -> bool {
        needed
            .givers
            .iter()
            .any(|giver| *giver != Giver::TheMac && !self.hold(giver, &needed.name))
    }

    #[must_use]
    pub fn next(&self, needed: &[NeededKey]) -> Option<Due> {
        let due: Vec<(Giver, &str)> = needed
            .iter()
            .map(|key| Some((self.giver_that_is_due(key)?, key.name.as_str())))
            .collect::<Option<_>>()?;
        let at_the_accounts = || due.iter().filter(|(giver, _)| *giver != Giver::TheMac);
        let giver = at_the_accounts()
            .find(|(_, name)| self.hold_one_for(name))
            .or_else(|| at_the_accounts().next())
            .map_or(Giver::TheMac, |(giver, _)| giver.clone());
        Some(Due {
            names: due
                .iter()
                .filter(|(of, _)| *of == giver)
                .map(|(_, name)| (*name).to_owned())
                .collect(),
            giver,
        })
    }
}
