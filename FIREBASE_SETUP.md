# Google 계정 로그인 및 동기화 설정

BookCase v13에는 Firebase Authentication의 Google 로그인 코드와 Cloud Firestore 자동 동기화 코드가 포함되어 있습니다. **Firebase 프로젝트를 실제로 설정하기 전에는 로그인 및 클라우드 동기화가 비활성화되며, 기존 로컬 기록 기능은 그대로 사용할 수 있습니다.** Google Books의 도서 검색 API 키만으로는 사용자 로그인이나 동기화 기능을 사용할 수 없습니다.

## 1. Firebase 프로젝트 생성

1. https://console.firebase.google.com/ 에 접속합니다.
2. 프로젝트 추가를 클릭해 BookCase 프로젝트를 생성합니다. 기존 Google Cloud 프로젝트를 연결해도 됩니다.
3. 프로젝트 개요에서 웹 앱 아이콘(`</>`)을 클릭하여 앱을 등록합니다.
4. 프로젝트 설정 → 일반 → 내 앱 → SDK 설정 및 구성에서 웹 앱의 `firebaseConfig` 정보를 찾습니다.

## 2. 웹 앱 구성 파일 작성

프로젝트의 `js/firebase-config.js`를 열고 빈 문자열을 본인의 Firebase 웹 앱 구성 값으로 바꿉니다. 예:

```js
const FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_WEB_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_WEB_APP_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_SENDER_ID"
};
```

빈 문자열 또는 예시 값을 실제 키 대신 사용하면 로그인되지 않습니다. Firebase 콘솔이 제공한 값 그대로 사용하세요. 개인 계정 비밀번호, 서비스 계정 JSON의 비밀 키, 서버용 인증 토큰은 절대로 이 파일에 넣지 않습니다. 도서 검색용 Google Books 키 역시 별도입니다. Firebase 웹 앱의 공개 구성 정보는 접근 통제를 대신하지 못하므로 반드시 아래 보안 규칙을 적용해야 합니다.

## 3. Google 로그인 활성화

1. Firebase 콘솔 → Authentication → 시작하기.
2. 로그인 방법(Sign-in method)에서 Google을 선택합니다.
3. Google 제공자를 활성화하고 필요한 프로젝트 지원 이메일을 지정한 뒤 저장합니다.
4. Authentication → Settings → Authorized domains에서 배포 사이트의 호스트 이름을 등록합니다.

예:
- GitHub Pages: `yuhyeonji0217.github.io` (실제 사용하는 도메인 확인)
- 개발 테스트: `localhost` (필요한 경우 개발용 프로젝트에 추가)

2025년 4월 28일 이후 생성된 Firebase 프로젝트는 localhost가 기본 승인 도메인에 포함되지 않을 수 있습니다. 운영 프로젝트의 승인 도메인은 실제 사용하는 주소로만 제한하세요.

## 4. Cloud Firestore 데이터베이스 생성

1. Firebase Console → Build → Firestore Database.
2. 데이터베이스 만들기를 누르고 프로젝트에 적합한 지역을 선택합니다.
3. 프로덕션 모드를 선택합니다. 테스트 모드에서 모든 사용자에게 데이터를 공개하는 규칙은 사용하지 마세요.
4. Firestore Database → Rules 탭에서 이 프로젝트의 `firestore.rules` 내용을 붙여넣고 게시합니다.

기존 프로젝트에서 규칙을 수정할 경우 기존 앱이 사용하는 다른 규칙을 덮어쓰지 않도록 주의합니다. 개인 전용 새 BookCase 프로젝트를 권장합니다.

데이터 문서 경로: `bookcaseAccounts/{로그인한 계정의 UID}`. 규칙은 본인의 계정 UID가 문서 경로와 일치할 때만 읽기와 쓰기를 허용합니다. 익명 사용자 및 다른 계정의 접근은 거부됩니다.

## 5. 브라우저에서 로그인 확인

1. 터미널로 BookCase 폴더에서 `python -m http.server 8000` (Windows의 경우 `py -m http.server 8000`)을 실행합니다.
2. 브라우저에서 http://localhost:8000 을 엽니다. 또는 등록된 HTTPS 사이트에서 실행합니다.
3. Settings → **Sign in with Google**을 클릭합니다.
4. Google 로그인 팝업에서 본인 계정을 선택합니다.
5. 로그인한 계정이 표시되면 **Sync Now**를 누릅니다.
6. 최초 클라우드에 내용이 없다면 로컬 기록 업로드 여부를 확인합니다. 기존 클라우드 기록이 다른 경우 어느 쪽을 사용할지 선택합니다.
7. 두 번째 기기에서 동일한 사이트 및 계정으로 로그인하고 Sync Now를 선택하여 기록을 확인합니다.

동기화 연결 이후에는 변경사항이 저장될 때마다 약 0.9초 뒤 동기화가 시도됩니다. 클라우드 문서 리스너, 탭 활성화 및 네트워크 재연결에도 최신 기록을 확인합니다. 서버와 로컬의 기록이 동시에 바뀌면 강제 병합하지 않고 어떤 버전을 사용할지 선택하도록 합니다. 다른 버전으로 덮어쓰기 전 복구용 JSON 백업을 확보합니다.

## 자주 발생하는 문제

| 문제 | 확인할 것 |
|---|---|
| 로그인 버튼 비활성화 | firebase-config.js의 필수 설정이 비어 있는지 확인 |
| file:// 주소에서 로그인 불가 | localhost 또는 HTTPS 배포 주소 사용 |
| unauthorized-domain | Firebase Authentication의 승인된 도메인에 정확한 호스트 추가 |
| popup-blocked / 팝업 닫힘 | 로그인 버튼을 직접 누르고 브라우저 팝업 차단 확인 |
| permission-denied | 프로젝트 ID, 로그인 제공자, Firestore 데이터베이스 및 게시한 규칙 확인 |
| 인터넷이 끊김 | 로컬 기록은 유지됩니다. 온라인 상태에서 다시 동기화 |
| 표시된 데이터가 다름 | 충돌 선택창에서 어느 기록을 유지할지 확인. 필요한 경우 JSON 백업 |
| 용량 초과 | 이 버전은 약 800KB의 전체 책장 스냅샷을 사용하므로 큰 데이터는 JSON으로 백업 |

Firebase 서비스의 사용량 및 비용은 사용자의 프로젝트 설정과 요금제에 따릅니다. 현재 프로젝트에 실제 계정 인증과 Firebase 배포는 수행하지 않았습니다. 본인의 프로젝트 설정 후 실제 로그인과 데이터 동기화를 반드시 테스트하세요.

공식 자료:
- https://firebase.google.com/docs/web/setup
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/auth/faq-and-troubleshooting
- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://firebase.google.com/docs/firestore/manage-data/transactions
