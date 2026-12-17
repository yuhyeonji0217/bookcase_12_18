/* book-search.js — 외부 API 검색과 자동 입력. 기능별 주석은 함수, 선언문, 이벤트 및 메소드의 역할을 설명합니다. */
/**
 * book-search.js — online catalog search.
 * Open Library is the default (no API key required). Google Books is optional
 * with a restricted browser API key supplied by the user. Neither API writes
 * to the reading journal. The user reviews the result before saving a book.
 */
// 상수 선언: GOOGLE_KEY_STORAGE 값을 현재 실행 범위에서 사용합니다.
const GOOGLE_KEY_STORAGE='whos-bookcase-google-key-v1';
// 상수 선언: PROVIDER_STORAGE 값을 현재 실행 범위에서 사용합니다.
const PROVIDER_STORAGE='whos-bookcase-search-provider-v1';
// 변수 선언: searchMode 값을 현재 실행 범위에서 사용합니다.
let searchMode='add', activeSearch=null, searchSerial=0;
// 변수 선언: searchStatusKey 값을 현재 실행 범위에서 사용합니다.
let searchStatusKey='searchHint', searchStatusParams={}, searchResults=[];
// 상수 선언: providerSelect 값을 현재 실행 범위에서 사용합니다.
const providerSelect=$('search-provider-select');
providerSelect.value=localStorage.getItem(PROVIDER_STORAGE)==='google'?'google':'openlibrary';
$('google-api-key').value=localStorage.getItem(GOOGLE_KEY_STORAGE)||'';
// 이름 있는 함수 정의: Google Books 선택 여부에 따라 API 키 입력 영역을 표시합니다.
function updateSearchProvider(){
  $('google-key-panel').hidden=providerSelect.value!=='google';
}
updateSearchProvider();
// change 이벤트 등록: 해당 요소 — 입력값이 변경되면 설정을 반영합니다.
providerSelect.addEventListener('change',()=>{
  localStorage.setItem(PROVIDER_STORAGE,providerSelect.value);updateSearchProvider();
  // Abort results from the old provider and reset the result list.
  cancelActiveSearch();searchResults=[];renderSearchResults();setSearchStatus('searchHint');
});
// click 이벤트 등록: save-api-key — 클릭했을 때 연결된 기능을 실행합니다.
$('save-api-key').addEventListener('click',()=>{
  // 상수 선언: key 값을 현재 실행 범위에서 사용합니다.
  const key=$('google-api-key').value.trim();
  if(key)localStorage.setItem(GOOGLE_KEY_STORAGE,key);
  else localStorage.removeItem(GOOGLE_KEY_STORAGE);
  setSearchStatus(key?'keySaved':'keyMissing');
});

// Both APIs return different shapes. Normalize once into our own book schema.
const first=v=>Array.isArray(v)?v.find(item=>typeof item==='string'&&item.trim())||'':typeof v==='string'?v.trim():'';
// 상수 선언: textValue 값을 현재 실행 범위에서 사용합니다.
const textValue=v=>typeof v==='string'?v.trim():'';
// 상수 선언: validPages 값을 현재 실행 범위에서 사용합니다.
const validPages=v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):'';
// 상수 선언: isbnValue 값을 현재 실행 범위에서 사용합니다.
const isbnValue=values=>{
  // 상수 선언: valid 값을 현재 실행 범위에서 사용합니다.
  const valid=(Array.isArray(values)?values:[]).map(v=>String(v).replace(/[\s-]/g,'')).filter(v=>/^(?:\d{13}|\d{9}[\dXx])$/.test(v));
  return valid.find(v=>v.length===13)||valid[0]||'';
};
// 이름 있는 함수 정의: API가 반환한 분류를 기본 책장 장르 이름과 연결합니다.
function genreFromCategories(categories=[]){
  // 상수 선언: names 값을 현재 실행 범위에서 사용합니다.
  const names=(Array.isArray(categories)?categories:[]).map(x=>String(x).toLowerCase());
  if(names.some(x=>/self[- ]help|자기계발/.test(x)))return 'Self-help';
  if(names.some(x=>/essay|에세이/.test(x)))return 'Essay';
  if(names.some(x=>/nonfiction|non-fiction/.test(x)))return 'Uncategorized';
  if(names.some(x=>/fiction|novel|소설/.test(x)))return 'Fiction';
  if(names.some(x=>/science|과학/.test(x)))return 'Science';
  if(names.some(x=>/philosophy|humanities|history|인문/.test(x)))return 'Humanities';
  return 'Uncategorized';
}
// 이름 있는 함수 정의: Open Library 응답의 서지·ISBN·표지 필드를 공통 책 객체로 변환합니다.
function normalizeOpenLibrary(doc){
  // Work-level fields can describe multiple editions. Prefer the chosen
  // edition fields where available and always allow correction in the form.
  const edition=doc.editions?.docs?.[0]||{};
  // 상수 선언: coverID 값을 현재 실행 범위에서 사용합니다.
  const coverID=edition.cover_i||doc.cover_i;
  // 상수 선언: isbn 값을 현재 실행 범위에서 사용합니다.
  const isbn=isbnValue(edition.isbn||doc.isbn);
  // 상수 선언: cover 값을 현재 실행 범위에서 사용합니다.
  const cover=coverID&&/^\d+$/.test(String(coverID))?
    'https://covers.openlibrary.org/b/id/'+coverID+'-L.jpg?default=false':
    isbn?'https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(isbn)+'-L.jpg?default=false':'';
  return {
    title:textValue(edition.title)||textValue(doc.title),
    author:(Array.isArray(edition.author_name)?edition.author_name:Array.isArray(doc.author_name)?doc.author_name:[]).filter(v=>typeof v==='string').join(', '),
    publisher:first(edition.publisher)||first(doc.publisher),
    pages:validPages(edition.number_of_pages||doc.number_of_pages_median),
    genre:genreFromCategories(doc.subject),isbn,cover,
    source:'Open Library',sourceId:textValue(edition.key)||textValue(doc.key)
  };
}
// 이름 있는 함수 정의: Google Books 응답의 volumeInfo를 공통 책 객체로 변환합니다.
function normalizeGoogle(item){
  // 상수 선언: info 값을 현재 실행 범위에서 사용합니다.
  const info=item.volumeInfo||{};
  // 상수 선언: identifiers 값을 현재 실행 범위에서 사용합니다.
  const identifiers=(Array.isArray(info.industryIdentifiers)?info.industryIdentifiers:[]).map(v=>v.identifier);
  return {
    title:textValue(info.title),
    author:(Array.isArray(info.authors)?info.authors:[]).filter(v=>typeof v==='string').join(', '),
    publisher:textValue(info.publisher),pages:validPages(info.pageCount),genre:genreFromCategories(info.categories),
    isbn:isbnValue(identifiers),cover:safeCoverURL(info.imageLinks?.thumbnail||info.imageLinks?.smallThumbnail),
    source:'Google Books',sourceId:textValue(item.id)
  };
}
// Explicit ISBN syntax avoids matching arbitrary text containing the digits.
// 이름 있는 함수 정의: ISBN으로 검색할 때 공백과 하이픈을 제거하고 검색어 문법을 지정합니다.
function queryForAPI(value){
  // 상수 선언: clean 값을 현재 실행 범위에서 사용합니다.
  const clean=value.trim().replace(/[\s-]/g,'').replace(/^isbn:/i,'');
  return /^(?:\d{13}|\d{9}[\dXx])$/.test(clean)?'isbn:'+clean:value.trim();
}
// 이름 있는 함수 정의: 선택된 API에 fetch 요청을 보내고 응답 JSON을 읽어 공통 객체로 반환합니다.
async function fetchSearch(provider,query,signal){
  // 상수 선언: url 값을 현재 실행 범위에서 사용합니다.
  const url=new URL(provider==='google'?'https://www.googleapis.com/books/v1/volumes':'https://openlibrary.org/search.json');
  url.searchParams.set('q',queryForAPI(query));
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(provider==='google'){
    // 상수 선언: key 값을 현재 실행 범위에서 사용합니다.
    const key=localStorage.getItem(GOOGLE_KEY_STORAGE)||'';
    if(!key)throw new Error('KEY_MISSING');
    url.searchParams.set('key',key);
    url.searchParams.set('maxResults','20');
    url.searchParams.set('printType','books');
  }else{
    url.searchParams.set('limit','20');
    url.searchParams.set('lang',currentLanguage);
    url.searchParams.set('fields','key,title,author_name,publisher,number_of_pages_median,cover_i,isbn,subject,editions,editions.key,editions.title,editions.author_name,editions.publisher,editions.number_of_pages,editions.isbn,editions.cover_i');
  }
  // 상수 선언: response 값을 현재 실행 범위에서 사용합니다.
  const response=await fetch(url.toString(),{signal,cache:'no-store',credentials:'omit'});
  if(!response.ok)throw new Error('HTTP_'+response.status);
  // 상수 선언: result 값을 현재 실행 범위에서 사용합니다.
  const result=await response.json();
  // 상수 선언: list 값을 현재 실행 범위에서 사용합니다.
  const list=provider==='google'?result.items:result.docs;
  if(!Array.isArray(list))return [];
  return list.map(provider==='google'?normalizeGoogle:normalizeOpenLibrary).filter(book=>book.title).slice(0,20);
}
// 이름 있는 함수 정의: 검색 진행, 완료 또는 오류 문구를 화면에 표시합니다.
function setSearchStatus(key,params={}){
  searchStatusKey=key;searchStatusParams=params;
  $('search-status').textContent=t(key,params);
}
// 이름 있는 함수 정의: 검색 창 제목과 결과를 현재 언어에 맞게 다시 표시합니다.
function updateSearchLanguage(){
  $('search-heading').textContent=t(searchMode==='cover'?'coverSearch':'searchBooks');
  setSearchStatus(searchStatusKey,searchStatusParams);
  renderSearchResults();
}
// 이름 있는 함수 정의: 검색 결과마다 표지와 서지 정보가 있는 선택 버튼을 생성합니다.
function renderSearchResults(){
  // 상수 선언: list 값을 현재 실행 범위에서 사용합니다.
  const list=$('search-results');list.replaceChildren();
  // 반복문: 여러 항목을 순서대로 처리합니다.
  for(const book of searchResults){
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const item=document.createElement('button');item.type='button';item.className='search-result';
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const frame=document.createElement('span');frame.className='result-cover';
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const fallback=document.createElement('span');fallback.className='result-cover-fallback';frame.append(fallback);
    // 상수 선언: cover 값을 현재 실행 범위에서 사용합니다.
    const cover=safeCoverURL(book.cover);
    // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
    if(cover){
      // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
      img.hidden=true;
      img.onload=()=>{if(img.naturalWidth>1){img.hidden=false;fallback.hidden=true;}};
      img.onerror=()=>{img.hidden=true;fallback.hidden=false;};
      img.src=cover;frame.append(img);
    }
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const body=document.createElement('span');
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const title=document.createElement('span');title.className='result-title';title.textContent=book.title;
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const meta=document.createElement('span');meta.className='result-meta';
    meta.textContent=[book.author,book.publisher,book.pages?t('pageLabel',{pages:book.pages}):'',book.source].filter(Boolean).join(' · ');
    body.append(title,meta);
    // DOM 메소드: createElement()로 화면에 추가할 HTML 요소를 생성합니다.
    const arrow=document.createElement('span');arrow.className='result-arrow';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');
    item.append(frame,body,arrow);item.addEventListener('click',()=>selectSearchResult(book));list.append(item);
  }
}
// 이름 있는 함수 정의: 검색 결과에서 표지만 갱신하거나 등록 폼에 도서 정보를 입력합니다.
function selectSearchResult(book){
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(searchMode==='cover'){
    // 상수 선언: target 값을 현재 실행 범위에서 사용합니다.
    const target=currentBook();if(!target)return;
    // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
    if(!safeCoverURL(book.cover)){setSearchStatus('coverMissing');return;}
    // Choosing a cover never overwrites the user's title, page count or notes.
    target.cover=safeCoverURL(book.cover);target.coverColor='';target.coverColorSource='';saveBooks();
    $('search-dialog').close();renderDetail();return;
  }
  $('search-dialog').close();openAddBook(book);
}
// 이름 있는 함수 정의: AbortController로 이전 요청을 취소하여 늦게 도착한 결과의 덮어쓰기를 방지합니다.
function cancelActiveSearch(){
  searchSerial++;
  // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
  if(activeSearch){activeSearch.abort();activeSearch=null;}
  $('search-results').setAttribute('aria-busy','false');
}
// 이름 있는 함수 정의: 검색어를 검증하고 요청·응답·오류 및 시간 제한을 처리합니다.
async function runSearch(){
  // 상수 선언: query 값을 현재 실행 범위에서 사용합니다.
  const query=$('search-query').value.trim();
  if(!query)return;
  cancelActiveSearch();
  // 상수 선언: serial 값을 현재 실행 범위에서 사용합니다.
  const serial=searchSerial,provider=providerSelect.value,controller=new AbortController();
  activeSearch=controller;
  searchResults=[];renderSearchResults();setSearchStatus('searching');
  $('search-results').setAttribute('aria-busy','true');
  // 상수 선언: timeout 값을 현재 실행 범위에서 사용합니다.
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
    // 상수 선언: results 값을 현재 실행 범위에서 사용합니다.
    const results=await fetchSearch(provider,query,controller.signal);
    if(serial!==searchSerial)return;
    searchResults=results;renderSearchResults();
    setSearchStatus(results.length?'searchCount':'searchEmpty',{count:results.length});
  }catch(error){
    if(serial!==searchSerial)return;
    setSearchStatus(error.message==='KEY_MISSING'?'keyMissing':provider==='google'?'googleError':'searchError');
  }finally{
    clearTimeout(timeout);
    // 조건문: 필요한 조건이 성립할 때만 아래 동작을 수행합니다.
    if(serial===searchSerial){activeSearch=null;$('search-results').setAttribute('aria-busy','false');}
  }
}
// 이름 있는 함수 정의: 검색 모드를 선택하고 새 도서 또는 기존 책의 표지 검색을 시작합니다.
function openSearch(mode='add'){
  searchMode=mode;cancelActiveSearch();searchResults=[];renderSearchResults();
  // 상수 선언: book 값을 현재 실행 범위에서 사용합니다.
  const book=mode==='cover'?currentBook():null;
  $('search-query').value=book?(book.isbn||book.title):'';
  $('search-manual').hidden=mode==='cover';
  $('search-heading').textContent=t(mode==='cover'?'coverSearch':'searchBooks');
  setSearchStatus('searchHint');updateSearchProvider();$('search-dialog').showModal();
  $('search-query').focus();
  if(book)runSearch();
}
// 클릭 이벤트 등록: Add Book은 검색부터 시작하고 직접 입력도 선택할 수 있습니다.
$('add-book').addEventListener('click',()=>openSearch());
// click 이벤트 등록: find-cover — 클릭했을 때 연결된 기능을 실행합니다.
$('find-cover').addEventListener('click',()=>openSearch('cover'));
// submit 이벤트 등록: search-form — 폼 제출 시 입력값을 처리합니다.
$('search-form').addEventListener('submit',e=>{e.preventDefault();runSearch();});
// click 이벤트 등록: close-search — 클릭했을 때 연결된 기능을 실행합니다.
$('close-search').addEventListener('click',()=>$('search-dialog').close());
// click 이벤트 등록: search-close-bottom — 클릭했을 때 연결된 기능을 실행합니다.
$('search-close-bottom').addEventListener('click',()=>$('search-dialog').close());
// close 이벤트 등록: search-dialog — 모달이 닫힌 후 상태를 정리합니다.
$('search-dialog').addEventListener('close',()=>cancelActiveSearch());
// click 이벤트 등록: search-manual — 클릭했을 때 연결된 기능을 실행합니다.
$('search-manual').addEventListener('click',()=>{$('search-dialog').close();openAddBook();});
