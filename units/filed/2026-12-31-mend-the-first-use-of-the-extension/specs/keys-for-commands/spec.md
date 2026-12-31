## MODIFIED Requirements

### Requirement: The edit screen of a key shows no control for its environment

The edit screen that the extension shows for a key has no field, no list and no button for the `environment` of the key.

#### Scenario: The edit screen of a key with both

- **WHEN** a person opens the edit screen of a key with the environment `production` and `level: asked`, and that of a key with neither, on a device that shares the entries of no company, where no issuer serves the two keys, no use of them was recorded and neither holds an earlier value or a passkey
- **THEN** each of the two screens shows the fields `이름`, `사이트 주소`, `아이디`, `새 비밀번호` and `메모`, the lists `종류` and `쓸 때 확인`, the buttons `삭제`, `다른 기기로 보내기`, `취소` and `저장`, and no other control, and no control of the first has `production` or `asked` as its value
