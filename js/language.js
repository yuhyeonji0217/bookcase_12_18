/* language.js — 언어 선택 및 설정 저장. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/* Language picker: changing language never changes stored book records. */
// click 이벤트 등록: language-settings — 클릭했을 때 연결된 기능을 실행합니다.
$('language-settings').addEventListener('click', () => $('language-dialog').showModal());
// click 이벤트 등록: close-language — 클릭했을 때 연결된 기능을 실행합니다.
$('close-language').addEventListener('click', () => $('language-dialog').close());
document.querySelectorAll('[data-language]').forEach(button => {
  // click 이벤트 등록: 해당 요소 — 클릭했을 때 연결된 기능을 실행합니다.
  button.addEventListener('click', () => {
    currentLanguage = button.dataset.language;
    localStorage.setItem(LANGUAGE_KEY, currentLanguage);
    applyLanguage();
    notifyLocalChange();
    $('language-dialog').close();
  });
});
