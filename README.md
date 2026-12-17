# Who's Bookcase v13

v12의 책장과 사용자가 저장한 독서 기록을 유지하며 제목, 날짜, 통합 설정, 글꼴, 표지 대표색 및 Google 계정 동기화 기능을 추가한 버전입니다.

## 실행 방법

1. ZIP을 압축 해제하고 폴더 안의 `index.html`을 여세요.
2. 도서 검색 및 Google 로그인을 테스트하려면 폴더에서 아래 명령을 실행하고 `http://localhost:8000`을 여세요.

    ```bash
    python -m http.server 8000
    ```

   Windows에서 `python` 명령이 인식되지 않을 경우 `py -m http.server 8000`을 사용할 수 있습니다.
3. GitHub Pages에 배포할 때는 폴더 구조를 유지하고 기존 주소에서 파일을 교체하세요. Firebase 로그인 설정은 [FIREBASE_SETUP.md](FIREBASE_SETUP.md)를 참고하세요.

## v13 기능

| 기능 | 사용 방법 |
|---|---|
| 제목 전체 변경 | 초기 책장 제목 위에 마우스를 가져간 뒤 클릭 |
| 책 추가 | Add Book → API 검색 → 검색 결과 선택 및 정보 확인 → 저장. Enter Manually로 직접 등록 가능 |
| 책 삭제 | Delete Book → 삭제할 책 클릭 및 확인 |
| 다크 모드 | Dark Mode / Light Mode 클릭 |
| 통합 설정 | Settings에서 장르·글꼴·언어·책등 색상 모드·계정 및 동기화 선택 |
| 독서 기간 | 상세 화면의 Reading Dates 클릭 → 시작일·완독일 입력. 첫 독서 진행률 등록 시 시작일, 완독으로 변경할 때 종료일 자동 기록 |
| 최근 기록 날짜 | 진행률 막대 클릭 → 읽은 페이지 및 기록 날짜 수정 |
| 문장·메모 날짜 | 새로 기록하면 오늘 날짜로 시작. 날짜 수정 가능. 이전 v12 기록의 모르는 날짜는 빈 값으로 유지 |
| 글꼴 | 모던 고딕, 클래식 명조, 시스템 기본, 고정폭, 둥근 고딕. 기기에 설치된 글꼴과 대체 글꼴 사용 |
| 책등 색상 | By Genre 또는 Dominant Cover Color 선택 |
| Google 계정 | Firebase 웹 앱 설정 이후 Settings → Google 계정 로그인 → 지금 동기화 |
| 백업 | Settings에서 JSON 내보내기·가져오기. 동기화 충돌 해결 시 복구용 백업 내보내기 |

### 표지 대표 색상 계산

`cover-colors.js`의 Canvas에 표지 이미지를 48×72 픽셀로 그린 후, RGB 채널을 8개 범위로 나누어 유사 색상을 그룹화합니다. 가장 큰 픽셀 그룹의 평균 RGB가 책등 배경색으로 적용됩니다. 투명한 픽셀은 제외합니다.

표지 주소의 CORS 정책 때문에 원격 이미지 픽셀을 읽지 못할 경우, 책장에는 기존 장르 색상을 표시합니다. 상세 화면에서 **Sample Cover Image**를 눌러 직접 선택한 표지 이미지의 색상을 구할 수 있습니다. 선택한 로컬 이미지 원본은 외부에 전송하거나 저장하지 않고 계산된 HEX 값만 기록합니다. 표지가 바뀌면 이전의 대표 색상도 초기화됩니다. 모든 표지의 자동 색상 추출을 보장하지는 않습니다.

### 도서 검색 API

Open Library는 키 없이 이용하며, Google Books는 사용자가 발급한 Google Books API 키를 입력해야 합니다. API 응답의 제목·저자·출판사·페이지·ISBN·표지·장르를 등록 폼에 채웁니다. 외부 서비스의 응답, 판본 및 호출 제한에 따라 정보가 누락되거나 다를 수 있습니다. API 키는 해당 브라우저에만 저장되고 동기화 데이터에 포함되지 않습니다.

### 저장 및 동기화

로컬 저장 키를 유지하므로 기존 **동일 브라우저와 동일 웹사이트 Origin**의 v12 도서 및 장르 정보가 보존됩니다. 이전 제목은 전체 제목으로 변환하고, 기존 문자열 형식의 메모와 문장은 `{text,date}` 구조로 변경합니다. 날짜가 없었던 기존 기록에는 임의 날짜를 넣지 않습니다.

Firebase 설정이 완료되기 전에는 로컬 저장 기능만 동작합니다. 완료 후 로그인한 계정별로 Firestore에 책, 기록, 제목, 장르, 테마, 글꼴 및 언어 설정을 저장할 수 있습니다. 최초 동기화 시 동의를 받고, 두 기기의 기록이 서로 다르면 사용자가 선택할 때만 어느 한쪽을 덮어씁니다. 이 구현은 전체 책장 스냅샷 단위 동기화이며 여러 기기에서 동시에 편집한 개별 문장을 자동 병합하지 않습니다. 한 계정의 클라우드 스냅샷은 약 800KB로 제한됩니다. 로그아웃해도 현재 브라우저의 로컬 기록은 유지됩니다. 공용 기기라면 사용을 마친 뒤 로컬 데이터를 별도로 관리하세요.

## 파일별 구성

| 파일 | 기능 |
|---|---|
| index.html | 책장, 상세 화면, 입력 및 설정 모달의 HTML 구조 |
| css/style.css | 흑백 레이아웃, 반응형 스타일, 글꼴, 날짜 및 설정 디자인 |
| js/config.js | 공통 변수, 이전 기록 변환, 저장 및 날짜 검증 |
| js/i18n.js | 한국어·영어 번역 사전 |
| js/owner.js | 책장 전체 제목 수정 |
| js/genres.js | 장르 선택, 추가, 삭제 및 색상 설정 |
| js/themes.js | 라이트/다크 모드 |
| js/settings.js | 통합 설정, 글꼴, 책등 색상 모드, JSON 내보내기 |
| js/cover-colors.js | 표지의 대표색 분석, CORS 실패 대체 처리 |
| js/shelf.js | 책의 크기·배치·색상·드래그 정렬 |
| js/detail.js | 책 표지, 독서 진행률, 시작일·완독일·최근 기록 날짜 |
| js/book-actions.js | 책 등록·수정·삭제 및 입력 검증 |
| js/notes.js | 인상 깊은 문장과 메모 및 날짜 |
| js/language.js | 언어 변경·저장 |
| js/book-search.js | 도서 검색 API, 표지 검색, 검색 결과 자동 입력 |
| js/firebase-config.js | 사용자 Firebase 웹 앱의 구성 정보 |
| js/cloud-sync.js | Google 인증, 계정별 동기화, 충돌 감지, 백업 복원 |
| js/app.js | 프로그램 초기 실행 |
| firestore.rules | 계정 UID 기반 Firestore 읽기·쓰기 규칙 |
| FIREBASE_SETUP.md | 별도 Firebase 설정 방법 |

모든 HTML, CSS, JavaScript 파일에 한국어 주석을 작성했습니다. 이름 있는 함수 정의, 변수 및 상수 선언, 조건문과 반복문, DOM 이벤트 및 저장 메소드 등의 실행 목적을 설명합니다.

## 검증 내역

- JavaScript 구문 검사 및 HTML의 ID/스크립트 참조, 번역 키 존재 여부 확인
- 예제 데이터 기반 이전 기록 변환, 제목 수정, 날짜 입력 및 검증, 대표색 계산, 장르색 대체, 글꼴 변경, API 검색 결과 정규화 테스트
- 가상 Firestore 응답을 사용한 최초 업로드, 원격 업데이트 수신, 로컬 수정 업로드, 동시 변경 충돌 처리 테스트
- 실제 Firebase 프로젝트와 실제 Google 계정 로그인을 사용한 종단 간 검증 및 원격 표지의 브라우저별 CORS 동작 검증은 아직 수행하지 못했습니다. Firebase 구성 및 실제 브라우저 실행 후 추가 확인이 필요합니다.

API 문서:
- https://openlibrary.org/dev/docs/api/search
- https://developers.google.com/books/docs/v1/using
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/firestore/manage-data/transactions
