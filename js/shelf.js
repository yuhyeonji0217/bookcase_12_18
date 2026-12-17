/* shelf.js — 책장의 배치와 드래그 정렬. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/** shelf.js — rendering, top-first packing, click-to-open and drag ordering. */
// 이름 있는 함수 정의: 책 목록을 윗칸부터 배치하고 두께, 색, 클릭, 드래그 속성을 설정합니다.
function renderShelf(){
  // 상수 선언: top 값을 현재 실행 범위에서 사용합니다.
  const top=$('shelf-top'), bottom=$('shelf-bottom');
  // DOM 메소드: replaceChildren()으로 이전 표시 내용을 제거한 뒤 새로 그립니다.
  top.replaceChildren(); bottom.replaceChildren();
  $('book-total').textContent=books.length===1&&currentLanguage==='en'?'1 book':t('booksCount',{count:books.length});
  top.dataset.empty=books.length ? '' : t('emptyShelf');
  if ($('shelf-view').hidden) return;
  // Measure the available width so the first row is filled before the second.
  const css=getComputedStyle(top);
  // 상수 선언: capacity 값을 현재 실행 범위에서 사용합니다.
  const capacity=top.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
  // 상수 선언: gap 값을 현재 실행 범위에서 사용합니다.
  const gap=parseFloat(css.columnGap)||4;
  // 변수 선언: used 값을 현재 실행 범위에서 사용합니다.
  let used=0,onBottom=false;
  books.forEach(book=>{
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const el=document.createElement('button');
    el.type='button'; el.className='book'+(book.id===selectedId?' selected':'');
    el.textContent=book.title;
    el.title=book.title+' — '+(book.author||t('missingValue'))+' · '+t('dragHint');
    el.setAttribute('aria-label',book.title+' — '+(book.author||t('missingValue')));
    el.draggable=!deleteMode; el.dataset.bookId=book.id;
    // 상수 선언: width 값을 현재 실행 범위에서 사용합니다.
    const width=bookWidth(book.pages);
    // 상수 선언: color 값을 현재 실행 범위에서 사용합니다.
    const color=spineColorForBook(book);
    el.style.width=width+'px';
    el.style.height=(145+(Number(book.heightSeed)||0)%55)+'px';
    el.style.backgroundColor=color;
    el.style.color=spineTextColor(color);
    // 표지 모드가 선택되어 있으면 아직 추출하지 못한 책의 색상을 비동기로 계산합니다.
    requestCoverColor(book);
    // A normal click opens the detail page. Deletion is a separate explicit mode.
    // click 이벤트 등록: 해당 요소 — 클릭했을 때 연결된 기능을 실행합니다.
    el.addEventListener('click',()=>{
      // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
      if(deleteMode){deleteBookById(book.id);return;}
      selectedId=book.id; openDetail(book.id);
    });
    // dragstart 이벤트 등록: 해당 요소 — 드래그를 시작할 때 선택한 책을 기억합니다.
    el.addEventListener('dragstart',e=>{
      // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
      if(deleteMode){e.preventDefault();return;}
      draggedBookId=book.id; selectedId=book.id; el.classList.add('dragging');
      e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',String(book.id));
    });
    // dragend 이벤트 등록: 해당 요소 — 드래그 종료 후 배치를 갱신합니다.
    el.addEventListener('dragend',()=>{draggedBookId=null;renderShelf();});
    // dragover 이벤트 등록: 해당 요소 — 드롭 가능한 위치를 확인합니다.
    el.addEventListener('dragover',e=>{
      if(!draggedBookId||draggedBookId===book.id)return;
      e.preventDefault();e.dataTransfer.dropEffect='move';
      document.querySelectorAll('.book').forEach(node=>node.classList.remove('drop-before','drop-after'));
      el.classList.add(e.clientX>el.getBoundingClientRect().left+el.offsetWidth/2?'drop-after':'drop-before');
    });
    // drop 이벤트 등록: 해당 요소 — 드래그한 책을 대상 위치에 삽입합니다.
    el.addEventListener('drop',e=>{
      e.preventDefault();e.stopPropagation();
      if(!draggedBookId||draggedBookId===book.id)return;
      moveBook(draggedBookId,book.id,e.clientX>el.getBoundingClientRect().left+el.offsetWidth/2);
    });
    // 상수 선언: needed 값을 현재 실행 범위에서 사용합니다.
    const needed=width+(used>0?gap:0);
    if(!onBottom&&used+needed>capacity)onBottom=true;
    (onBottom?bottom:top).appendChild(el);
    if(!onBottom)used+=needed;
  });
}
// 이름 있는 함수 정의: 배열에서 책을 이동하여 사용자가 정렬한 순서를 저장합니다.
function moveBook(sourceId,targetId,after=false){
  // 상수 선언: from 값을 현재 실행 범위에서 사용합니다.
  const from=books.findIndex(b=>String(b.id)===String(sourceId));
  if(from<0)return;
  const [moved]=books.splice(from,1);
  // 상수 선언: to 값을 현재 실행 범위에서 사용합니다.
  const to=books.findIndex(b=>String(b.id)===String(targetId));
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(to<0){books.splice(from,0,moved);return;}
  books.splice(to+(after?1:0),0,moved);
  saveBooks();renderShelf();
}
