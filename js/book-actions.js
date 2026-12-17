/* book-actions.js — 책 등록·수정·삭제 및 삭제 모드. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/** book-actions.js — shared manual/imported book forms, editing, deletion. */
// 이름 있는 함수 정의: 선택한 책의 데이터를 수정 폼에 채웁니다.
function openBookEditor(){
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=currentBook(); if(!book)return;
  renderGenreOptions();const form=$('edit-book-form');
  // 반복문: 여러 항목을 순서대로 처리합니다.
  for(const key of ['title','author','publisher','pages','isbn','cover']){
    form.elements.namedItem(key).value=book[key]??'';
  }
  $('edit-genre').value=book.genre;
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if($('edit-genre').value!==book.genre){
    $('edit-genre').value='__custom__';$('edit-genre-custom').value=book.genre||'Uncategorized';
  }
  updateCustomGenre('edit-genre','edit-genre-custom');
  $('edit-book-dialog').showModal();
}
// 반복문: 여러 항목을 순서대로 처리합니다.
for(const id of ['detail-title','detail-author','detail-publisher','detail-genre','detail-isbn']){
  // click 이벤트 등록: 해당 요소 — 클릭했을 때 연결된 기능을 실행합니다.
  $(id).addEventListener('click',openBookEditor);
  // keydown 이벤트 등록: 해당 요소 — 키보드 조작을 처리합니다.
  $(id).addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openBookEditor();}});
}
// click 이벤트 등록: cancel-edit-book — 클릭했을 때 연결된 기능을 실행합니다.
$('cancel-edit-book').addEventListener('click',()=>$('edit-book-dialog').close());

// Both adding and editing use the same validation, including imported API data.
// 이름 있는 함수 정의: FormData에서 책 데이터를 추출하고 필수 항목, 페이지 수 및 표지 URL을 검증합니다.
function readBookForm(form,genre){
  // 상수 선언: data 값을 현재 실행 범위에서 사용합니다.
  const data=new FormData(form), str=k=>String(data.get(k)??'').trim();
  // 상수 선언: title 값을 현재 실행 범위에서 사용합니다.
  const title=str('title'),author=str('author'),publisher=str('publisher'),pages=Number(str('pages')),isbn=str('isbn'),rawCover=str('cover'),cover=safeCoverURL(rawCover);
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!title){alert(t('bookTitleRequired'));return null;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!genre){alert(t('missingGenre'));return null;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!Number.isSafeInteger(pages)||pages<1){alert(t('invalidPages'));return null;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(rawCover&&!cover){alert(t('badCover'));return null;}
  return {title,author,publisher,genre,pages,isbn,cover};
}
// 이름 있는 함수 정의: 등록하지 않은 장르라면 장르 데이터에 추가하고 저장합니다.
function ensureGenre(genre){
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!Object.hasOwn(genres,genre)){genres[genre]='#a5a5a5';saveGenres();}
}
// submit 이벤트 등록: edit-book-form — 폼 제출 시 입력값을 처리합니다.
$('edit-book-form').addEventListener('submit',e=>{
  e.preventDefault();const book=currentBook();if(!book)return;
  // 상수 선언: values 값을 현재 실행 범위에서 사용합니다.
  const values=readBookForm(e.currentTarget,selectedGenre('edit-genre','edit-genre-custom'));if(!values)return;
  // 상수 선언: readPages 값을 현재 실행 범위에서 사용합니다.
  const readPages=Number(book.readPages)||0;
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(readPages>values.pages&&!confirm(t('pagesReduced',{readPages,pages:values.pages})))return;
  ensureGenre(values.genre);
  // 표지 URL 변경 시 이전 표지에서 계산한 대표 색을 제거합니다.
  if(book.cover!==values.cover){book.coverColor='';book.coverColorSource='';}
  // 상수 선언: wasFinished 값을 현재 실행 범위에서 사용합니다.
  const wasFinished=readPages>=Number(book.pages);
  Object.assign(book,values,{readPages:Math.min(readPages,values.pages)});
  if(wasFinished&&book.readPages<book.pages)book.finishedAt='';
  saveBooks();renderDetail();$('edit-book-dialog').close();
});

// The search module calls this with normalized metadata; manual entry calls it without data.
let pendingImport=null;
// 이름 있는 함수 정의: API 결과 또는 빈 값을 등록 양식에 채워 사용자의 확인을 받습니다.
function openAddBook(imported=null){
  // 상수 선언: form 값을 현재 실행 범위에서 사용합니다.
  const form=$('book-form');form.reset();renderGenreOptions();
  $('book-genre').value='Uncategorized';updateCustomGenre('book-genre','book-genre-custom');
  pendingImport=imported;
  $('book-import-hint').hidden=!imported;
  $('book-import-hint').textContent=imported?t('reviewImport'):'';
  $('add-cover-preview').hidden=true;$('add-cover-image').removeAttribute('src');
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(imported){
    // 반복문: 여러 항목을 순서대로 처리합니다.
    for(const key of ['title','author','publisher','pages','isbn','cover']){
      form.elements.namedItem(key).value=imported[key]??'';
    }
    if(imported.genre && Object.hasOwn(genres,imported.genre))$('book-genre').value=imported.genre;
    // Imported values remain editable, including unknown or approximate page counts.
    const cover=safeCoverURL(imported.cover);
    // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
    if(cover){
      $('add-cover-image').onerror=()=>$('add-cover-preview').hidden=true;
      $('add-cover-image').src=cover;$('add-cover-preview').hidden=false;
    }
  }
  $('book-dialog').showModal();
}
// 클릭 이벤트는 book-search.js에서 검색 모달과 직접 입력 기능으로 연결합니다.
$('cancel-book').addEventListener('click',()=>$('book-dialog').close());
// close 이벤트 등록: book-dialog — 모달이 닫힌 후 상태를 정리합니다.
$('book-dialog').addEventListener('close',()=>{pendingImport=null;});
// submit 이벤트 등록: book-form — 폼 제출 시 입력값을 처리합니다.
$('book-form').addEventListener('submit',e=>{
  e.preventDefault();
  // 상수 선언: values 값을 현재 실행 범위에서 사용합니다.
  const values=readBookForm(e.currentTarget,selectedGenre('book-genre','book-genre-custom'));if(!values)return;
  // A manually entered ISBN can also locate a cover, even without an API search.
  if(!values.cover){
    // 상수 선언: isbn 값을 현재 실행 범위에서 사용합니다.
    const isbn=values.isbn.replace(/[\s-]/g,'');
    // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
    if(/^(?:\d{13}|\d{9}[\dXx])$/.test(isbn))values.cover='https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(isbn)+'-L.jpg?default=false';
  }
  ensureGenre(values.genre);
  books.push({...values,id:makeBookID(),readPages:0,comments:[],sentences:[],startedAt:'',finishedAt:'',lastReadAt:'',coverColor:'',heightSeed:Math.floor(Math.random()*55),source:pendingImport?.source||'manual',sourceId:pendingImport?.sourceId||''});
  saveBooks();renderShelf();$('book-dialog').close();
});

// 이름 있는 함수 정의: 삭제 모드에 따라 버튼 문구 및 책장 상태를 변경합니다.
function updateDeleteUI(){
  $('delete-book').textContent=t(deleteMode?'deleteMode':'static2');
  $('delete-book').setAttribute('aria-pressed',String(deleteMode));
  $('delete-status').hidden=!deleteMode;
  $('delete-status').textContent=deleteMode?t('deleteInstruction'):'';
  document.querySelector('.bookshelf').classList.toggle('delete-mode',deleteMode);
}
// 이름 있는 함수 정의: 확인 후 선택한 책 ID만 배열에서 제거합니다.
function deleteBookById(id){
  if(!confirm(t('confirmDeleteBook')))return;
  books=books.filter(book=>book.id!==id);
  selectedId=null;deleteMode=false;saveBooks();updateDeleteUI();renderShelf();
}
// click 이벤트 등록: delete-book — 클릭했을 때 연결된 기능을 실행합니다.
$('delete-book').addEventListener('click',()=>{
  deleteMode=!deleteMode;selectedId=null;updateDeleteUI();renderShelf();
});
// keydown 이벤트 등록: 해당 요소 — 키보드 조작을 처리합니다.
document.addEventListener('keydown',e=>{
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(e.key==='Escape'&&deleteMode&&!document.querySelector('dialog[open]')){
    deleteMode=false;updateDeleteUI();renderShelf();
  }
});
// click 이벤트 등록: back — 클릭했을 때 연결된 기능을 실행합니다.
$('back').addEventListener('click',()=>{
  currentId=null;selectedId=null;$('detail-view').hidden=true;$('shelf-view').hidden=false;renderShelf();
});
