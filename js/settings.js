/**
 * settings.js — 통합 설정, 글꼴, 책등 색상 모드, JSON 백업
 * 글꼴은 사용자의 운영체제에 설치된 폰트를 우선 사용합니다.
 */

// 상수 선언: 선택한 글꼴 ID와 CSS font-family의 대응표입니다.
const FONT_OPTIONS = {
  sans: 'Arial, "Noto Sans KR", "Malgun Gothic", sans-serif',
  serif: 'Georgia, "Noto Serif KR", Batang, "AppleMyungjo", serif',
  system: 'system-ui, "Noto Sans KR", "Malgun Gothic", sans-serif',
  mono: '"Courier New", "D2Coding", "Malgun Gothic", monospace',
  rounded: '"Arial Rounded MT Bold", "Nanum Gothic", "Malgun Gothic", sans-serif'
};

// 이름 있는 함수 정의: 저장된 옵션을 CSS 변수와 설정 입력 요소에 반영합니다.
function applyPreferences() {
  const font = FONT_OPTIONS[preferences.font] || FONT_OPTIONS.sans;
  document.documentElement.style.setProperty('--app-font', font);
  $('font-select').value = preferences.font;
  $('spine-mode').value = preferences.colorMode;
  $('color-mode-hint').hidden = preferences.colorMode !== 'cover';
}

// 클릭 이벤트 등록: 설정 메뉴를 열기 전 현재 상태를 표시합니다.
$('open-settings').addEventListener('click', () => {
  applyPreferences();
  if (typeof renderCloudUI === 'function') renderCloudUI();
  $('settings-dialog').showModal();
});
// click 이벤트 등록: close-settings — 클릭했을 때 연결된 기능을 실행합니다.
$('close-settings').addEventListener('click', () => $('settings-dialog').close());

// change 이벤트 등록: 글꼴을 선택하면 화면 전체에 실시간으로 적용합니다.
$('font-select').addEventListener('change', event => {
  preferences.font = Object.hasOwn(FONT_OPTIONS,event.target.value)?event.target.value:'sans';
  savePreferences();
  applyPreferences();
});

// change 이벤트 등록: 장르 색상과 표지 대표 색상 중 책장 표시 방식을 바꿉니다.
$('spine-mode').addEventListener('change', event => {
  preferences.colorMode = event.target.value === 'cover' ? 'cover' : 'genre';
  savePreferences();
  applyPreferences();
  renderShelf();
});

// 이름 있는 함수 정의: 기록과 설정을 JSON 파일로 내보내기 위한 데이터 객체를 만듭니다.
// 도서 검색 API 키, Firebase 인증 토큰과 같은 인증 정보는 포함하지 않습니다.
// 이름 있는 함수 정의: createBookcaseSnapshot 기능을 필요할 때 호출할 수 있도록 독립된 실행 단위로 정의합니다.
function createBookcaseSnapshot() {
  return {books, genres:{...genres}, title:bookcaseTitle, theme:themeSetting.id,
    preferences:{...preferences}, language:currentLanguage};
}

// 클릭 이벤트 등록: 현재 독서 기록을 JSON 파일로 백업합니다.
$('export-books').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(createBookcaseSnapshot(),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='BookCase-backup-'+todayDate()+'.json';
  link.click();
  // 타이머: 다운로드가 시작된 뒤 임시 객체 URL을 해제합니다.
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
