#![cfg(test)]

use crate::asking_device::presence_of_the_tests;
use crate::commands::error_of;
use crate::home::Home;
use crate::mac_with_added_keys::Mac;
use rustls::pki_types::{CertificateDer, PrivatePkcs8KeyDer};
use rustls::{ServerConfig, ServerConnection, StreamOwned};
use std::io::{self, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::{Duration, SystemTime};
use vault_key::added_run::Runner;
use vault_key::asking::AskerOfARun;
use vault_key::asking_a_device::Asker;
use vault_key::client::{Order, Surroundings};
use vault_key::enclave::HelperProgram;
use vault_key::http::{read_head, values_of, write_head};
use vault_key::news::News;
use vault_key::parts::Parts;
use vault_key::protocol::Names;
use vault_key::sender::Sender;

const TIME_FOR_A_REQUEST: Duration = Duration::from_millis(200);

pub struct ServiceWithACertificate {
    pub port: u16,
    pub pem: String,
    certificate: CertificateDer<'static>,
    authorizations: Receiver<String>,
}

fn authorization_on(connection: TcpStream, config: &ServerConfig) -> Option<String> {
    let session = ServerConnection::new(config.clone().into()).ok()?;
    let mut reader = BufReader::new(StreamOwned::new(session, connection));
    let head = read_head(&mut reader).ok()?;
    let stream = reader.get_mut();
    let headers = ["content-length", "connection"].map(str::to_owned);
    let values = ["0", "close"].map(str::to_owned);
    let headers: Vec<_> = headers.into_iter().zip(values).collect();
    write_head(stream, "HTTP/1.1 200 OK", &headers).ok()?;
    stream.conn.send_close_notify();
    stream.flush().ok()?;
    Some(values_of(&head.headers, "authorization").join(","))
}

impl ServiceWithACertificate {
    pub fn new() -> Self {
        let certified =
            rcgen::generate_simple_self_signed(vec![String::from("localhost")]).unwrap();
        let certificate = certified.cert.der().clone();
        let key = PrivatePkcs8KeyDer::from(certified.signing_key.serialize_der());
        let provider = rustls::crypto::aws_lc_rs::default_provider();
        let config = ServerConfig::builder_with_provider(provider.into())
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_no_client_auth()
            .with_single_cert(vec![certificate.clone()], key.into())
            .unwrap();
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        let (heard, authorizations) = mpsc::channel();
        thread::spawn(move || {
            for connection in listener.incoming().flatten() {
                let authorization = authorization_on(connection, &config);
                if authorization.is_some_and(|sent| heard.send(sent).is_err()) {
                    return;
                }
            }
        });
        Self {
            port,
            pem: certified.cert.pem(),
            certificate,
            authorizations,
        }
    }

    pub fn address(&self) -> String {
        format!("https://localhost:{}", self.port)
    }

    pub fn authorizations_that_came(&self) -> Vec<String> {
        let mut came = Vec::new();
        while let Ok(authorization) = self.authorizations.recv_timeout(TIME_FOR_A_REQUEST) {
            came.push(authorization);
        }
        came
    }

    pub fn sender_that_trusts_it(&self) -> Sender {
        Sender::with_roots(vec![self.certificate.clone()]).unwrap()
    }
}

struct SurroundingsWithoutAnAgent;

impl Surroundings for SurroundingsWithoutAnAgent {
    fn start_the_agent(&self) -> io::Result<()> {
        Err(io::Error::other("no process is to be started"))
    }

    fn tell(&self, news: &News) {
        panic!("a run of an added key said: {news}");
    }

    fn wait(&self, pause: Duration, _goes_on: &dyn Fn() -> bool) {
        thread::sleep(pause);
    }

    fn is_told_to_end(&self) -> bool {
        false
    }
}

fn runner_that_trusts(service: &ServiceWithACertificate, home: &Home) -> Runner {
    Runner {
        asker: AskerOfARun {
            asker: Asker {
                places: home.places(),
                helper: HelperProgram {
                    program: presence_of_the_tests(),
                    words: Vec::new(),
                },
                sender: service.sender_that_trusts_it(),
                clock: Box::new(SystemTime::now),
            },
            hear_signals: Box::new(|| Err(io::Error::other("no signal is to be heard"))),
        },
        parts: Parts {
            places: home.places(),
            enclave: Box::new(home.world.enclave()),
            sender: service.sender_that_trusts_it(),
            clock: Box::new(SystemTime::now),
        },
    }
}

#[test]
fn a_run_of_a_key_whose_value_was_piped_into_the_add_sends_its_requests_with_that_value() {
    let mac = Mac::new();
    let service = ServiceWithACertificate::new();
    let sends_a_request =
        r#"curl -sf -o /dev/null -H "authorization: Bearer $TOKEN" "$ADDRESS/v1/models""#;

    let added = mac.add(
        &["records", "--scheme", "bearer", "--url", &service.address()],
        "the-value",
    );
    let status = runner_that_trusts(&service, &mac.home).run(
        Order {
            names: Names {
                name: String::from("records"),
                then: Vec::new(),
                environment: None,
            },
            variable_of_the_address: String::from("ADDRESS"),
            variable_of_the_token: String::from("TOKEN"),
            command: ["sh", "-c", sends_a_request].map(str::to_owned).to_vec(),
            added_keys: Vec::new(),
        },
        &SurroundingsWithoutAnAgent,
    );

    assert_eq!(added.status.code(), Some(0), "{}", error_of(&added));
    assert_eq!(status.unwrap(), 0);
    assert_eq!(service.authorizations_that_came(), ["Bearer the-value"]);
}
