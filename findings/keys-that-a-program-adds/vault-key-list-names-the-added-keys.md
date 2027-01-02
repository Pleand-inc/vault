# `vault key list` names the added keys

- waiting 2027-01-01: with no added and no allowed key the list does not say that the file of the vault may hold keys. An agent without a terminal cannot run `vault key list --vault`, so it learns no name that it can give to `vault key run`. The usage after a word that the list does not take leaves out the forms with `--vault`.
