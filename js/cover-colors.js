/**
 * cover-colors.js — 표지 대표 색상 추출 및 책등 색상 선택
 * Canvas의 픽셀을 양자화해 가장 많은 색상 구간의 평균 RGB를 구합니다.
 * 서버가 CORS를 허용하지 않는 원격 이미지는 픽셀 접근이 불가능하므로 장르 색상으로 대체합니다.
 */

// 상수 선언: 유효한 6자리 HEX 색상 형식을 검증하는 정규 표현식입니다.
const HEX_COLOR=/^#[0-9a-f]{6}$/i;
// Map 및 배열 선언: 표지별 처리 상태와 대기열을 기록하여 중복 요청을 방지합니다.
const colorAttempts=new Map();
const colorQueue=[];
let activeColorJobs=0;

// 이름 있는 함수 정의: 선택한 책의 색상 모드에 따라 사용할 HEX 값을 반환합니다.
function spineColorForBook(book){
  if(preferences.colorMode==='cover'&&HEX_COLOR.test(book.coverColor||''))return book.coverColor;
  return colorForGenre(book.genre||'Uncategorized');
}

// 이름 있는 함수 정의: RGBA 픽셀 배열을 색상 값으로 분석합니다.
function dominantColorFromPixels(pixels){
  const histogram=new Map();
  // 반복문: 픽셀마다 4개 값(R,G,B,A)을 읽고 투명한 픽셀은 제외합니다.
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],a=pixels[i+3];
    if(a<128)continue;
    // 비트 연산: RGB 채널을 32단계 간격의 구간으로 묶어 유사한 색을 계산합니다.
    const key=(r>>5)*64+(g>>5)*8+(b>>5);
    const bin=histogram.get(key)||{count:0,r:0,g:0,b:0};
    bin.count++;bin.r+=r;bin.g+=g;bin.b+=b;histogram.set(key,bin);
  }
  // 반복문: 가장 많은 픽셀이 속한 색상 구간을 찾습니다.
  let dominant=null;
  for(const bin of histogram.values())if(!dominant||bin.count>dominant.count)dominant=bin;
  if(!dominant)return '';
  // 배열 메소드: 각 채널 평균을 16진수 두 자리로 변환합니다.
  return '#'+[dominant.r,dominant.g,dominant.b].map(sum=>Math.round(sum/dominant.count).toString(16).padStart(2,'0')).join('');
}

// 이름 있는 함수 정의: 이미지를 작은 Canvas로 축소한 다음 픽셀을 읽습니다.
function sampleImageColor(image){
  if(image.naturalWidth<2||image.naturalHeight<2)return '';
  const canvas=document.createElement('canvas');
  canvas.width=48;canvas.height=72;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return '';
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  // getImageData(): CORS 제한으로 읽기 불가능한 이미지는 예외가 발생할 수 있습니다.
  return dominantColorFromPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data);
}

// 이름 있는 함수 정의: 비동기 이미지 로딩과 대표 색상 계산을 Promise로 연결합니다.
function readCoverColor(url,remote=true){
  return new Promise(resolve=>{
    const img=new Image();
    if(remote){img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';}
    let done=false;
    const finish=color=>{if(done)return;done=true;clearTimeout(timer);img.onload=null;img.onerror=null;resolve(color);};
    const timer=setTimeout(()=>finish(''),12000);
    img.onload=()=>{try{finish(sampleImageColor(img));}catch{finish('');}};
    img.onerror=()=>finish('');
    img.src=url;
  });
}

// 이름 있는 함수 정의: 화면에 이미 생성된 해당 책 버튼의 배경 및 글자색을 갱신합니다.
function refreshSpine(book){
  for(const element of document.querySelectorAll('.book')){
    if(element.dataset.bookId===String(book.id)){
      const color=spineColorForBook(book);
      element.style.backgroundColor=color;element.style.color=spineTextColor(color);
    }
  }
  if(currentBook()===book&&!$('detail-view').hidden)renderCoverColorControls(book);
}

// 이름 있는 함수 정의: 대기열에서 한 번에 최대 세 장을 처리하여 검색 API의 과도한 요청을 피합니다.
function drainColorQueue(){
  while(activeColorJobs<3&&colorQueue.length){
    const {book,url,key}=colorQueue.shift();activeColorJobs++;
    readCoverColor(url).then(color=>{
      colorAttempts.set(key,color?'done':'failed');
      // 조건문: 처리 중 삭제된 책이나 표지가 바뀐 책에는 이전 결과를 적용하지 않습니다.
      if(!books.includes(book)||safeCoverURL(book.cover)!==url)return;
      if(color&&!HEX_COLOR.test(book.coverColor||'')){
        book.coverColor=color;book.coverColorSource=url;
        saveBooks();
      }
      refreshSpine(book);
    }).finally(()=>{activeColorJobs--;drainColorQueue();});
  }
}
// 이름 있는 함수 정의: 표지 모드에서 아직 색상이 없는 책만 추출 대기열에 넣습니다.
function requestCoverColor(book){
  const url=safeCoverURL(book.cover);
  if(preferences.colorMode!=='cover'||!url||HEX_COLOR.test(book.coverColor||''))return;
  const key=url+'|'+book.id;
  if(colorAttempts.has(key))return;
  colorAttempts.set(key,'loading');colorQueue.push({book,url,key});drainColorQueue();
}

// 이름 있는 함수 정의: 표지 색 추출 상태 및 이미지 파일 선택 컨트롤을 표시합니다.
function renderCoverColorControls(book){
  $('cover-color-controls').hidden=preferences.colorMode!=='cover';
  if(preferences.colorMode!=='cover')return;
  const url=safeCoverURL(book.cover), key=url+'|'+book.id;
  if(HEX_COLOR.test(book.coverColor||'')){
    $('cover-color-status').textContent=t('coverColorFound')+' '+book.coverColor;
  }else if(url&&colorAttempts.get(key)==='loading'){
    $('cover-color-status').textContent=t('coverColorLoading');
  }else{
    $('cover-color-status').textContent=t('coverColorFallback');
  }
  requestCoverColor(book);
}

// change 이벤트 등록: 사용자가 직접 선택한 표지 이미지에서 색상을 계산합니다.
// 이미지 원본은 업로드하지 않으며 추출된 색상값만 독서 기록에 저장합니다.
// change 이벤트 등록: cover-color-file — 입력값이 변경되면 설정을 반영합니다.
$('cover-color-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0],book=currentBook();
  event.target.value='';
  if(!file||!book)return;
  if(!file.type.startsWith('image/')||file.size>15*1024*1024){alert(t('imageFileInvalid'));return;}
  const originalURL=safeCoverURL(book.cover);
  const url=URL.createObjectURL(file);
  $('cover-color-status').textContent=t('coverColorLoading');
  try{
    const color=await readCoverColor(url,false);
    if(!color){alert(t('imageFileInvalid'));renderCoverColorControls(book);return;}
    if(!books.includes(book)||safeCoverURL(book.cover)!==originalURL)return;
    book.coverColor=color;book.coverColorSource=originalURL||'local';
    saveBooks();refreshSpine(book);
  }finally{URL.revokeObjectURL(url);}
});
