#![cfg(test)]

use std::time::{Duration, SystemTime};
use vault_key::sigv4::{signed_headers, Signer, Unsigned};
use zeroize::Zeroizing;

const SECONDS_UNTIL_THE_DAY_OF_THE_EXAMPLES: u64 = 1_369_353_600;
const BODY_HASH_OF_NOTHING: &str =
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

fn signer_of_the_examples() -> Signer {
    Signer {
        access_key_id: String::from("AKIAIOSFODNN7EXAMPLE"),
        secret: Zeroizing::new(String::from("wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY")),
        region: String::from("us-east-1"),
    }
}

fn request_of_the_examples(method: &str, path: &str) -> Unsigned {
    Unsigned {
        method: method.to_owned(),
        host: String::from("examplebucket.s3.amazonaws.com"),
        path: path.to_owned(),
        query: String::new(),
        headers: Vec::new(),
        body: Vec::new(),
    }
}

fn value_of(headers: &[(String, String)], name: &str) -> String {
    headers
        .iter()
        .find(|(header, _)| header == name)
        .map(|(_, value)| value.clone())
        .unwrap()
}

fn authorization_of(request: &Unsigned) -> String {
    let time = SystemTime::UNIX_EPOCH + Duration::from_secs(SECONDS_UNTIL_THE_DAY_OF_THE_EXAMPLES);
    value_of(
        &signed_headers(request, &signer_of_the_examples(), time).unwrap(),
        "authorization",
    )
}

#[test]
fn signs_the_get_of_an_object_as_the_example_of_aws_does() {
    let mut request = request_of_the_examples("GET", "/test.txt");
    request.headers = vec![(String::from("Range"), String::from("bytes=0-9"))];

    assert_eq!(
        authorization_of(&request),
        "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,\
         SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,\
         Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"
    );
}

#[test]
fn signs_a_query_without_a_value_as_the_example_of_aws_does() {
    let mut request = request_of_the_examples("GET", "/");
    request.query = String::from("lifecycle");

    assert!(authorization_of(&request)
        .ends_with("Signature=fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543"));
}

#[test]
fn sorts_the_parts_of_a_query_as_the_example_of_aws_does() {
    let mut request = request_of_the_examples("GET", "/");
    request.query = String::from("prefix=J&max-keys=2");

    assert!(authorization_of(&request)
        .ends_with("Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7"));
}

#[test]
fn signs_a_body_and_an_escaped_path_as_the_example_of_aws_does() {
    let mut request = request_of_the_examples("PUT", "/test$file.text");
    request.headers = vec![
        (
            String::from("Date"),
            String::from("Fri, 24 May 2013 00:00:00 GMT"),
        ),
        (
            String::from("x-amz-storage-class"),
            String::from("REDUCED_REDUNDANCY"),
        ),
    ];
    request.body = b"Welcome to Amazon S3.".to_vec();

    assert_eq!(
        authorization_of(&request),
        "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,\
         SignedHeaders=date;host;x-amz-content-sha256;x-amz-date;x-amz-storage-class,\
         Signature=98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd"
    );
}

#[test]
fn gives_the_hash_of_the_body_and_the_time_with_the_authorization() {
    let request = request_of_the_examples("GET", "/test.txt");
    let time = SystemTime::UNIX_EPOCH + Duration::from_secs(SECONDS_UNTIL_THE_DAY_OF_THE_EXAMPLES);

    let headers = signed_headers(&request, &signer_of_the_examples(), time).unwrap();

    assert_eq!(
        value_of(&headers, "x-amz-content-sha256"),
        BODY_HASH_OF_NOTHING
    );
    assert_eq!(value_of(&headers, "x-amz-date"), "20130524T000000Z");
}

#[test]
fn signs_an_escape_in_small_letters_as_the_same_path() {
    let escaped_small = request_of_the_examples("PUT", "/test%24file.text");
    let mut escaped_large = request_of_the_examples("PUT", "/test$file.text");
    escaped_large.path = String::from("/test%24file.text")
        .to_uppercase()
        .replace("TEST", "test")
        .replace("FILE.TEXT", "file.text");

    assert_eq!(
        authorization_of(&escaped_small),
        authorization_of(&request_of_the_examples("PUT", "/test$file.text"))
    );
    assert_eq!(
        authorization_of(&escaped_large),
        authorization_of(&escaped_small)
    );
}

#[test]
fn joins_two_headers_of_one_name_in_the_order_they_are_sent_and_folds_the_spaces_of_a_value() {
    let mut twice = request_of_the_examples("GET", "/test.txt");
    twice.headers = vec![
        (String::from("x-amz-meta-run"), String::from("b")),
        (String::from("X-Amz-Meta-Run"), String::from("a")),
    ];
    let mut once = request_of_the_examples("GET", "/test.txt");
    once.headers = vec![(String::from("x-amz-meta-run"), String::from("  b,a  "))];
    let mut spaced = request_of_the_examples("GET", "/test.txt");
    spaced.headers = vec![(String::from("x-amz-meta-run"), String::from("b,   a"))];

    assert_eq!(authorization_of(&twice), authorization_of(&once));
    assert_ne!(authorization_of(&spaced), authorization_of(&once));
    assert!(authorization_of(&twice)
        .contains("SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-meta-run,"));
}
