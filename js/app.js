/**
 * app.js — 애플리케이션 실행의 진입점
 * 모든 기능 파일을 읽은 뒤 저장 데이터를 기반으로 화면을 초기화합니다.
 */

// 함수 호출: 제목, 번역 사전, 화면 테마 및 글꼴 설정을 적용합니다.
applyPreferences();
applyLanguage();
renderOwner();
applyTheme();

// 함수 호출: 장르 목록, 삭제 상태, 책장을 초기 화면에 구성합니다.
renderGenreOptions();
updateDeleteUI();
renderShelf();

// 비동기 함수 호출: Firebase가 설정되어 있는 경우에만 인증을 초기화합니다.
initializeCloud();

// resize 이벤트 등록: 화면 크기가 바뀌면 책장의 수용 가능한 가로 너비를 다시 계산합니다.
window.addEventListener('resize',()=>{if(!$('shelf-view').hidden)renderShelf();});
