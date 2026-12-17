/**
 * owner.js — 책장 제목 전체 변경 기능
 * 제목 텍스트, 브라우저 탭 제목, 저장 데이터를 하나의 변수로 관리합니다.
 */

// 이름 있는 함수 정의: 저장된 전체 제목을 화면과 브라우저 탭에 표시합니다.
function renderOwner() {
  // DOM 속성 변경: 사용자 입력값을 HTML로 해석하지 않고 일반 문자열로 표시합니다.
  $('owner-name').textContent = bookcaseTitle;
  $('font-preview-title').textContent = bookcaseTitle;
  document.title = bookcaseTitle;
}

// 클릭 이벤트 등록: 제목을 클릭하면 기존 제목을 입력창에 불러와 수정 모달을 엽니다.
$('edit-owner').addEventListener('click', () => {
  $('owner-input').value = bookcaseTitle;
  $('owner-dialog').showModal();
});

// 클릭 이벤트 등록: 취소 버튼으로 모달을 닫으며 저장값은 변경하지 않습니다.
$('cancel-owner').addEventListener('click', () => $('owner-dialog').close());

// submit 이벤트 등록: 입력값을 검증하고 전체 제목을 저장합니다.
$('owner-form').addEventListener('submit', event => {
  // 기본 동작 차단: 페이지 새로고침 없이 자바스크립트로 처리합니다.
  event.preventDefault();
  const title = $('owner-input').value.trim();
  // 조건문: 공백으로만 이루어진 제목은 저장하지 않습니다.
  if (!title) return;
  bookcaseTitle = title;
  localStorage.setItem(TITLE_KEY, title);
  notifyLocalChange();
  renderOwner();
  $('owner-dialog').close();
});
