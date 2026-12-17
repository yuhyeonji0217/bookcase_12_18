/* detail.js — 책 상세 화면과 날짜·진행률. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/** detail.js — actual cover display, metadata, progress and reading journal. */
// 이름 있는 함수 정의: 책장 화면을 숨기고 선택한 책의 상세 화면을 표시합니다.
function openDetail(id){currentId=id;$('shelf-view').hidden=true;$('detail-view').hidden=false;renderDetail();}
// Display the original book's cover; a neutral title page handles missing/failed images.
// 이름 있는 함수 정의: 원본 표지 이미지 또는 흑백 대체 표지를 표시합니다.
function renderCover(book){
  // 상수 선언: image 값을 현재 실행 범위에서 사용합니다.
  const image=$('detail-cover'),placeholder=$('detail-cover-placeholder');
  // 상수 선언: cover 값을 현재 실행 범위에서 사용합니다.
  const cover=safeCoverURL(book.cover);
  $('cover-placeholder-title').textContent=book.title;
  $('cover-placeholder-author').textContent=book.author||'';
  image.alt=book.title;
  image.onerror=()=>{image.hidden=true;placeholder.hidden=false;};
  image.onload=()=>{const valid=image.naturalWidth>1;image.hidden=!valid;placeholder.hidden=valid;};
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!cover){image.removeAttribute('src');image.hidden=true;placeholder.hidden=false;return;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(image.getAttribute('src')!==cover){image.hidden=true;placeholder.hidden=false;image.src=cover;}
  else if(image.complete&&image.naturalWidth>1){image.hidden=false;placeholder.hidden=true;}
  else{image.hidden=true;placeholder.hidden=false;}
}
// 이름 있는 함수 정의: 선택 책의 제목·저자·장르·표지 및 날짜가 있는 기록을 최신 상태로 그립니다.
function renderDetail(){
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=currentBook();if(!book)return;
  $('detail-title').textContent=book.title;
  $('detail-author').textContent=t('authorPrefix')+': '+(book.author||t('missingValue'));
  $('detail-publisher').textContent=t('publisherPrefix')+': '+(book.publisher||t('missingValue'));
  $('detail-genre').textContent=t('genrePrefix')+': '+displayGenre(book.genre||'Uncategorized');
  $('detail-isbn').textContent=t('isbn')+': '+(book.isbn||'');
  $('detail-isbn').hidden=!book.isbn;
  renderCover(book);updateProgress();renderReadingDates(book);renderCoverColorControls(book);
  // 반복문: 여러 항목을 순서대로 처리합니다.
  for(const type of ['sentences','comments']){
    // 상수 선언: list 값을 현재 실행 범위에서 사용합니다.
    const list=$(type);list.replaceChildren();
    (book[type]||[]).forEach((value,index)=>{
      // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
      const li=document.createElement('li');li.className='note-item';
      // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
      const content=document.createElement('span');content.className='note-text editable-note';
      content.textContent=value.text;content.tabIndex=0;content.setAttribute('role','button');
      content.title=t('editNote');
      // click 이벤트 등록: 해당 요소 — 클릭했을 때 연결된 기능을 실행합니다.
      content.addEventListener('click',()=>openNote(type,index));
      // keydown 이벤트 등록: 해당 요소 — 키보드 조작을 처리합니다.
      content.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openNote(type,index);}});
      // 조건문: 저장 날짜가 있을 때만 time 태그로 기록 날짜를 표시합니다.
      if(value.date && validDate(value.date)){
        // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
        const time=document.createElement('time');time.className='note-date';time.dateTime=value.date;time.textContent=value.date;li.appendChild(time);
      }
      li.appendChild(content);list.appendChild(li);
    });
  }
}
// 이름 있는 함수 정의: 읽은 페이지 수를 전체 페이지 수로 나눠 진행률을 계산합니다.
function updateProgress(){
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=currentBook();if(!book)return;
  // 상수 선언: read 값을 현재 실행 범위에서 사용합니다.
  const read=Math.max(0,Math.min(Number(book.readPages)||0,Number(book.pages)||0));
  // 상수 선언: percent 값을 현재 실행 범위에서 사용합니다.
  const percent=book.pages>0?Math.round(read/book.pages*100):0;
  $('progress-fill').style.width=percent+'%';
  $('progress-text').textContent=read+' / '+book.pages+' · '+percent+'%';
  document.querySelector('.progress').setAttribute('aria-valuenow',String(percent));
}
// 이름 있는 함수 정의: 읽은 페이지 수와 기록 날짜를 수정할 모달을 엽니다.
function openProgressEditor(){
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=currentBook();if(!book)return;
  $('read-pages').max=book.pages;$('read-pages').value=book.readPages||0;
  $('progress-date').value=todayDate();
  $('progress-dialog').showModal();$('read-pages').focus();
}
// click 이벤트 등록: progress-control — 클릭했을 때 연결된 기능을 실행합니다.
$('progress-control').addEventListener('click',openProgressEditor);
// keydown 이벤트 등록: progress-control — 키보드 조작을 처리합니다.
$('progress-control').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openProgressEditor();}});
// click 이벤트 등록: cancel-progress — 클릭했을 때 연결된 기능을 실행합니다.
$('cancel-progress').addEventListener('click',()=>$('progress-dialog').close());
// submit 이벤트 등록: progress-form — 폼 제출 시 입력값을 처리합니다.
$('progress-form').addEventListener('submit',e=>{
  e.preventDefault();const book=currentBook();if(!book)return;
  // 상수 선언: input 값을 현재 실행 범위에서 사용합니다.
  const input=$('read-pages'),value=Number(input.value);
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(input.value.trim()===''||!Number.isInteger(value)||value<0||value>book.pages){alert(t('pagesRange',{pages:book.pages}));return;}
  // 진행률을 수정한 날짜를 저장하되 이전 시작일을 추측하지 않습니다.
  const date=$('progress-date').value;
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(!validDate(date)){alert(t('invalidDate'));return;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(value>0 && book.startedAt && date<book.startedAt){
    alert(t('dateOrder'));return;
  }
  // 상수 선언: previousRead 값을 현재 실행 범위에서 사용합니다.
  const previousRead=Number(book.readPages)||0;
  book.readPages=value;book.lastReadAt=date;
  // 첫 기록 날짜를 시작일로 설정하고 완독 시 종료일을 기록합니다.
  if(value>0&&previousRead===0&&!book.startedAt)book.startedAt=date;
  if(value===book.pages&&previousRead<book.pages&&!book.finishedAt)book.finishedAt=date;
  // 진행값을 완독 이전으로 정정하면 자동 종료일을 지웁니다.
  if(value<book.pages&&previousRead>=book.pages)book.finishedAt='';
  saveBooks();updateProgress();renderReadingDates(book);$('progress-dialog').close();
});


// 이름 있는 함수 정의: 독서 기간과 마지막 진행률 기록 날짜를 보여 줍니다.
function renderReadingDates(book){
  // 상수 선언: started 값을 현재 실행 범위에서 사용합니다.
  const started=book.startedAt||t('missingValue'),finished=book.finishedAt||t('missingValue');
  $('reading-dates-text').textContent=started+' ~ '+finished;
  $('last-reading-date').hidden=!book.lastReadAt;
  $('last-reading-date').textContent=book.lastReadAt?t('lastReadDate')+': '+book.lastReadAt:'';
}
// 클릭 이벤트 등록: 시작일·종료일을 직접 수정할 수 있는 날짜 모달을 엽니다.
$('edit-dates').addEventListener('click',()=>{
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=currentBook();if(!book)return;
  $('started-date').value=book.startedAt||'';$('finished-date').value=book.finishedAt||'';
  $('dates-dialog').showModal();
});
// click 이벤트 등록: cancel-dates — 클릭했을 때 연결된 기능을 실행합니다.
$('cancel-dates').addEventListener('click',()=>$('dates-dialog').close());
// submit 이벤트 등록: 입력한 날짜의 유효성과 시작일/종료일 순서를 검증합니다.
$('dates-form').addEventListener('submit',event=>{
  event.preventDefault();const book=currentBook();if(!book)return;
  // 상수 선언: start 값을 현재 실행 범위에서 사용합니다.
  const start=$('started-date').value,finish=$('finished-date').value;
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if((start&&!validDate(start))||(finish&&!validDate(finish))){alert(t('invalidDate'));return;}
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(start&&finish&&finish<start){alert(t('dateOrder'));return;}
  book.startedAt=start;book.finishedAt=finish;saveBooks();renderReadingDates(book);$('dates-dialog').close();
});
