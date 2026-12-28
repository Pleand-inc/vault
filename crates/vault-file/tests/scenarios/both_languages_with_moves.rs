#![cfg(test)]

use crate::both_languages::{entries_in, Extension};
use crate::support::{
    entries_from, fields_in, ids_of, vault_with, FieldsAsWritten, World, PASSWORD,
};
use std::path::PathBuf;
use vault_file::entry::{entries_in_use, without_the_entry, Entry, Field};
use vault_file::stored::write_the_vault;

const FIELDS_THAT_BOTH_SIDES_KEEP: [&str; 4] = [
    "company",
    "movedTo",
    "passwordToChangeSince",
    "passkeyToChangeSince",
];

const ENTRIES_OF_A_COMPANY_AND_OF_THE_PERSON: &str = r#"[
    {"id":"of-a-company","title":"메일","password":"p@ss","company":"00000000-0000-4000-8000-0000000000a1",
     "passwordToChangeSince":"2026-12-05T09:10:11.012Z","passkeyToChangeSince":"2026-12-05T09:10:11.012Z"},
    {"id":"moved","title":"옛 자리","password":"p@ss","movedTo":"of-the-person"},
    {"id":"of-the-person","title":"새 자리","password":"p@ss"}
]"#;

fn file_with(world: &World, entries: &str) -> PathBuf {
    let file = world.vault_file();
    write_the_vault(&file, &vault_with(entries).vault).unwrap();
    file
}

fn kept_fields_of(entry: &Entry) -> FieldsAsWritten {
    let mut fields = fields_in(&serde_json::to_string(entry).unwrap());
    fields.retain(|name, _value| FIELDS_THAT_BOTH_SIDES_KEEP.contains(&name.as_str()));
    fields
}

fn json_of_kept_fields(entries: &[Entry]) -> String {
    let kept: Vec<FieldsAsWritten> = entries.iter().map(kept_fields_of).collect();
    serde_json::to_string(&kept).unwrap()
}

fn assert_both_sides_show(entries: &str, shown: &[&str]) {
    let world = World::new();
    let file = file_with(&world, entries);

    let by_the_extension = entries_from(&Extension::does("open-in-use", &file).with(&[PASSWORD]));
    let here = entries_in(&file, PASSWORD);

    assert_eq!(
        ids_of(&by_the_extension.iter().collect::<Vec<_>>()),
        shown,
        "the extension: {entries}"
    );
    assert_eq!(ids_of(&entries_in_use(&here)), shown, "here: {entries}");
}

#[test]
fn the_extension_changes_a_note_and_keeps_the_fields_of_a_company_that_were_written_here() {
    let world = World::new();
    let file = file_with(&world, ENTRIES_OF_A_COMPANY_AND_OF_THE_PERSON);
    let before = entries_in(&file, PASSWORD);

    Extension::does("save-in-the-popup", &file).with(&[
        PASSWORD,
        "of-a-company",
        r#"{"notes":"바꾼 메모"}"#,
    ]);

    let after = entries_in(&file, PASSWORD);
    assert_eq!(after[0].text(Field::Notes), "바꾼 메모");
    assert_eq!(json_of_kept_fields(&after), json_of_kept_fields(&before));
}

#[test]
fn an_entry_that_the_extension_moved_is_one_entry_here_and_goes_as_one() {
    let world = World::new();
    let file = file_with(
        &world,
        r#"[{"id":"old","title":"메일","password":"p@ss","company":"00000000-0000-4000-8000-0000000000a1","passwordToChangeSince":"2026-12-05T09:10:11.012Z"}]"#,
    );

    Extension::does("save-in-the-popup", &file).with(&[PASSWORD, "old", r#"{"company":null}"#]);

    let entries = entries_in(&file, PASSWORD);
    let used = entries_in_use(&entries);
    assert_eq!([entries.len(), used.len()], [2, 1]);
    assert_ne!(used[0].text(Field::Id), "old");
    assert_eq!(
        json_of_kept_fields(&[used[0].clone()]),
        r#"[{"passwordToChangeSince":"2026-12-05T09:10:11.012Z"}]"#
    );
    let id = used[0].text(Field::Id).to_owned();
    assert!(without_the_entry(entries, Some(&id)).is_empty());
}

#[test]
fn both_sides_show_the_same_entries_of_a_file_with_moves() {
    for (entries, shown) in [
        (
            ENTRIES_OF_A_COMPANY_AND_OF_THE_PERSON,
            vec!["of-a-company", "of-the-person"],
        ),
        (
            r#"[{"id":"a","password":"","movedTo":"b"},{"id":"b","password":"","movedTo":"c"},{"id":"c","password":""}]"#,
            vec!["c"],
        ),
        (
            r#"[{"id":"a","password":"","movedTo":"b"},{"id":"c","password":""}]"#,
            vec!["a", "c"],
        ),
        (
            r#"[{"id":"a","password":"","movedTo":{"id":"c"}},{"id":"b","password":"","movedTo":""},{"id":"c","password":""}]"#,
            vec!["a", "b", "c"],
        ),
    ] {
        assert_both_sides_show(entries, &shown);
    }
}

#[test]
fn both_sides_show_each_entry_of_a_circle_of_moves_and_none_that_leads_into_it() {
    for (entries, shown) in [
        (
            r#"[{"id":"old","password":"","movedTo":"a"},{"id":"a","password":"","movedTo":"a"}]"#,
            vec!["a"],
        ),
        (
            r#"[{"id":"old","password":"","movedTo":"a"},{"id":"a","password":"","movedTo":"b"},{"id":"b","password":"","movedTo":"a"}]"#,
            vec!["a", "b"],
        ),
        (
            r#"[{"id":"old","password":"","movedTo":"a"},{"id":"a","password":"","movedTo":"b"},{"id":"b","password":"","movedTo":"c"},{"id":"c","password":"","movedTo":"a"}]"#,
            vec!["a", "b", "c"],
        ),
    ] {
        assert_both_sides_show(entries, &shown);
    }
}
