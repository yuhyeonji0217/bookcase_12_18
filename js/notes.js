/**
 * notes.js — 문장·메모 추가 및 수정, 삭제, 기록 날짜 저장
 * 기존 문자열은 config.js에서 {text, date} 구조로 이전됩니다.
 */

// 이름 있는 함수 정의: 새 기록 또는 수정할 기록을 입력 모달에 표시합니다.
function openNote(type,index=null){
  noteType=type;
  editingNoteIndex=index;
  const editing=index!==null;
  const entry=editing?currentBook()?.[type]?.[index]:null;
  $('note-heading').textContent=(type==='comments'?t('notes'):t('sentences'))+' — '+(editing?t('edit'):t('add'));
  $('note-content').value=entry?.text||'';
  // 조건 연산자: 새 기록은 오늘 날짜, 기존 미기록 날짜는 빈 값으로 유지합니다.
  $('note-date').value=editing?(entry?.date||''):todayDate();
  $('delete-note').hidden=!editing;
  $('note-dialog').showModal();
}

// 클릭 이벤트 등록: 각각 문장과 메모 작성 창을 엽니다.
$('add-comment').addEventListener('click',()=>openNote('comments'));
// click 이벤트 등록: add-sentence — 클릭했을 때 연결된 기능을 실행합니다.
$('add-sentence').addEventListener('click',()=>openNote('sentences'));
// click 이벤트 등록: cancel-note — 클릭했을 때 연결된 기능을 실행합니다.
$('cancel-note').addEventListener('click',()=>{$('note-dialog').close();editingNoteIndex=null;});

// submit 이벤트 등록: 기록의 날짜와 내용을 함께 보관합니다.
$('note-form').addEventListener('submit',event=>{
  event.preventDefault();
  const text=$('note-content').value.trim();
  const date=$('note-date').value;
  const book=currentBook();
  if(!text||!book)return;
  // 조건문: 날짜 미입력은 허용하지만 잘못된 날짜는 저장하지 않습니다.
  if(date&&!validDate(date)){alert(t('invalidDate'));return;}
  if(!Array.isArray(book[noteType]))book[noteType]=[];
  const entry={text,date};
  // 배열 메소드: 새 항목은 push(), 수정 항목은 기존 인덱스에 덮어씁니다.
  if(editingNoteIndex===null)book[noteType].push(entry);
  else if(editingNoteIndex>=0&&editingNoteIndex<book[noteType].length)book[noteType][editingNoteIndex]=entry;
  saveBooks();renderDetail();$('note-dialog').close();editingNoteIndex=null;
});

// 클릭 이벤트 등록: 사용자가 확인했을 때만 선택한 문장 또는 메모를 삭제합니다.
$('delete-note').addEventListener('click',()=>{
  const book=currentBook();
  if(!book||editingNoteIndex===null||!confirm(t('confirmDeleteNote')))return;
  book[noteType].splice(editingNoteIndex,1);
  saveBooks();renderDetail();$('note-dialog').close();editingNoteIndex=null;
});
