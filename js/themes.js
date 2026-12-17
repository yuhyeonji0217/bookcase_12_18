/* themes.js — 흑백 화면 테마 설정. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/**
 * themes.js — v12 light/dark switch.
 * All interface colors come from CSS variables; genre colors are independent.
 */
// 이름 있는 함수 정의: 현재 테마를 HTML data-theme 속성과 버튼의 상태에 반영합니다.
function applyTheme(){
  // 상수 선언: dark 값을 현재 실행 범위에서 사용합니다.
  const dark = themeSetting.id === 'black';
  document.documentElement.dataset.theme = dark ? 'black' : 'white';
  // 상수 선언: control 값을 현재 실행 범위에서 사용합니다.
  const control = $('theme-settings');
  control.textContent = t(dark ? 'lightMode' : 'darkMode');
  control.setAttribute('aria-pressed', String(dark));
}
// click 이벤트 등록: theme-settings — 클릭했을 때 연결된 기능을 실행합니다.
$('theme-settings').addEventListener('click', () => {
  themeSetting = {id: themeSetting.id === 'black' ? 'white' : 'black'};
  localStorage.setItem(THEME_KEY, JSON.stringify(themeSetting));
  applyTheme();
  notifyLocalChange();
});
