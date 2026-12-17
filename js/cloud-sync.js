/**
 * cloud-sync.js — Google 로그인과 계정별 독서기록 동기화
 * Firebase Auth는 사용자의 계정을 인증하고 Firestore는 해당 UID의 데이터만 저장합니다.
 * 최초 연결 및 충돌 시 사용자 선택을 받으며, 기록 덮어쓰기 전 복구용 백업을 남깁니다.
 */

// 상수 선언: 동기화 메타데이터와 복구 파일에 사용하는 로컬 저장 키입니다.
const CLOUD_META_KEY='whos-bookcase-cloud-meta-v13';
const CLOUD_RECOVERY_KEY='whos-bookcase-cloud-recovery-v13';
const MAX_CLOUD_BYTES=800000;
// 변수 선언: SDK, 로그인 정보, 동기화 상태와 비동기 작업을 공유합니다.
const cloud={sdk:null,auth:null,db:null,user:null,status:'cloudNotConfigured',params:{},
  ready:false,busy:false,enabled:false,timer:null,rerun:false,conflict:null,unwatch:null,applying:false};

// 이름 있는 함수 정의: Firebase 웹 앱 구성의 필수 값을 확인합니다.
function hasFirebaseConfig(){
  return ['apiKey','authDomain','projectId','appId'].every(key=>typeof FIREBASE_CONFIG[key]==='string'&&FIREBASE_CONFIG[key].trim());
}
// 이름 있는 함수 정의: 상태를 번역 키로 보관하여 언어 변경 이후에도 다시 표시합니다.
function setCloudStatus(status,params={}){
  cloud.status=status;cloud.params=params;renderCloudUI();
}
// 이름 있는 함수 정의: 로그인·동기화 버튼과 충돌 해결 영역의 상태를 갱신합니다.
function renderCloudUI(){
  const signed=Boolean(cloud.user);
  $('cloud-status').textContent=t(cloud.status,cloud.params);
  $('cloud-account').hidden=!signed;
  $('cloud-account').textContent=cloud.user?.email||cloud.user?.displayName||'';
  $('google-login').hidden=signed;
  $('google-login').disabled=!cloud.ready||cloud.busy;
  $('cloud-sync-now').hidden=!signed;
  $('cloud-sync-now').disabled=cloud.busy;
  $('google-logout').hidden=!signed;
  $('google-logout').disabled=cloud.busy;
  $('cloud-setup-hint').hidden=hasFirebaseConfig();
  $('cloud-conflict').hidden=!cloud.conflict;
  $('use-cloud').disabled=cloud.busy||!cloud.conflict?.remotePayload;
  $('use-device').disabled=cloud.busy;
  $('recovery-backup').hidden=!localStorage.getItem(CLOUD_RECOVERY_KEY);
  if(cloud.conflict)$('cloud-conflict-info').textContent=t('cloudConflict',{local:cloud.conflict.localCount,remote:cloud.conflict.remoteCount});
  $('cloud-alert').hidden=!cloud.conflict&&!(cloud.enabled&&['cloudError','cloudSize','cloudBackupFailed'].includes(cloud.status));
  $('cloud-alert').textContent=t('syncAttention');
}

// 이름 있는 비동기 함수 정의: 필요한 SDK만 인터넷에서 가져와 Firebase 앱을 초기화합니다.
// 구성이 비어 있으면 외부 SDK를 요청하지 않고 로컬 모드로 동작합니다.
// 이름 있는 함수 정의: initializeCloud 기능을 필요할 때 호출할 수 있도록 독립된 실행 단위로 정의합니다.
async function initializeCloud(){
  if(!hasFirebaseConfig()){setCloudStatus('cloudNotConfigured');return;}
  if(location.protocol==='file:'){setCloudStatus('cloudHostRequired');return;}
  setCloudStatus('cloudConnecting');
  try{
    // Promise.all(): 앱, 인증 및 Firestore 모듈을 병렬로 가져옵니다.
    const base='https://www.gstatic.com/firebasejs/11.6.1/';
    const [appSdk,authSdk,dbSdk]=await Promise.all([
      import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')
    ]);
    cloud.sdk={...authSdk,...dbSdk};
    const app=appSdk.initializeApp(FIREBASE_CONFIG);
    cloud.auth=authSdk.getAuth(app);cloud.db=dbSdk.getFirestore(app);
    cloud.ready=true;
    // 인증 상태 리스너: 사용자가 바뀌면 이전 계정의 진행 중인 감시를 중단합니다.
    authSdk.onAuthStateChanged(cloud.auth,user=>{
      if(cloud.unwatch)cloud.unwatch();cloud.unwatch=null;
      clearTimeout(cloud.timer);cloud.conflict=null;cloud.rerun=false;
      cloud.user=user||null;
      const meta=readJSON(CLOUD_META_KEY,null);
      cloud.enabled=Boolean(user&&meta?.uid===user.uid);
      if(!user){setCloudStatus('cloudReady');return;}
      setCloudStatus(cloud.enabled?'cloudWorking':'cloudSignedIn');
      if(cloud.enabled){startCloudWatch();scheduleCloudSync();}
    },()=>setCloudStatus('cloudAuthError'));
  }catch{cloud.ready=false;setCloudStatus('cloudError');}
}

// 클릭 이벤트 등록: 로그인 팝업을 사용자가 직접 클릭했을 때 엽니다.
$('google-login').addEventListener('click',async()=>{
  if(!cloud.ready||cloud.busy)return;
  cloud.busy=true;setCloudStatus('cloudConnecting');
  try{
    const provider=new cloud.sdk.GoogleAuthProvider();
    await cloud.sdk.signInWithPopup(cloud.auth,provider);
  }catch{setCloudStatus('cloudAuthError');}
  finally{cloud.busy=false;renderCloudUI();}
});

// 클릭 이벤트 등록: 현재 계정과 동기화를 종료하지만 이 기기의 독서 데이터는 남깁니다.
$('google-logout').addEventListener('click',async()=>{
  if(!cloud.user||cloud.busy)return;
  clearTimeout(cloud.timer);cloud.enabled=false;
  try{
    localStorage.removeItem(CLOUD_META_KEY);
    await cloud.sdk.signOut(cloud.auth);setCloudStatus('cloudSignedOut');
  }catch{setCloudStatus('cloudError');}
});

// 이름 있는 함수 정의: 객체의 키 순서를 정렬하여 동일한 데이터에 동일한 문자열을 만듭니다.
function canonicalJSON(value){
  if(Array.isArray(value))return '['+value.map(canonicalJSON).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonicalJSON(value[key])).join(',')+'}';
  return JSON.stringify(value)??'null';
}
// 이름 있는 비동기 함수 정의: SHA-256을 사용해 두 기기의 기록 변경 여부를 비교합니다.
async function snapshotHash(payload){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
// 이름 있는 함수 정의: 계정 UID를 경로에 사용해 계정별 문서를 분리합니다.
function cloudRef(uid){return cloud.sdk.doc(cloud.db,'bookcaseAccounts',uid);}
// 이름 있는 함수 정의: 로컬 스냅샷을 읽고 Firestore 용량에 맞춰 검증합니다.
function snapshotPayload(){
  const payload=canonicalJSON(createBookcaseSnapshot());
  if(new TextEncoder().encode(payload).length>MAX_CLOUD_BYTES)throw new Error('CLOUD_SIZE');
  return payload;
}
// 이름 있는 함수 정의: 서버가 보낸 스냅샷을 검증하고 JSON 데이터로 변환합니다.
function parseCloudPayload(payload){
  if(typeof payload!=='string'||new TextEncoder().encode(payload).length>MAX_CLOUD_BYTES)throw new Error('INVALID_PAYLOAD');
  const data=JSON.parse(payload);
  if(!data||!Array.isArray(data.books)||!data.genres||typeof data.genres!=='object'||Array.isArray(data.genres)||typeof data.title!=='string')throw new Error('INVALID_PAYLOAD');
  if(data.books.some(book=>!book||typeof book.title!=='string'||book.id==null||!Number.isSafeInteger(Number(book.pages))||Number(book.pages)<1))throw new Error('INVALID_PAYLOAD');
  return data;
}
// 이름 있는 함수 정의: 적용했던 원격 문서 버전과 해시를 로컬에 저장합니다.
function setCloudBaseline(uid,revision,hash){
  if(cloud.user?.uid!==uid)return;
  localStorage.setItem(CLOUD_META_KEY,JSON.stringify({uid,revision,hash}));
  cloud.enabled=true;cloud.conflict=null;
  setCloudStatus('cloudSynced',{time:new Date().toLocaleTimeString(currentLanguage==='ko'?'ko-KR':'en-US',{hour:'2-digit',minute:'2-digit'})});
  startCloudWatch();
}
// 이름 있는 함수 정의: 설정 창 외의 편집 모달이 열려 있으면 자동 덮어쓰기를 지연합니다.
function editingOpen(){
  return [...document.querySelectorAll('dialog[open]')].some(dialog=>dialog.id!=='settings-dialog');
}
// 이름 있는 함수 정의: 클라우드 기록을 적용하기 전에 현재 데이터를 복구용으로 저장합니다.
function applyCloudPayload(payload){
  const data=parseCloudPayload(payload);
  try{localStorage.setItem(CLOUD_RECOVERY_KEY,JSON.stringify(createBookcaseSnapshot()));}
  catch{throw new Error('BACKUP_FAILED');}
  cloud.applying=true;
  try{
    // 데이터 이전: 기존 문자열 메모도 날짜 객체로 변환하며 잘못된 값은 기본값으로 설정합니다.
    books=normalizeBooks(data.books);
    genres=Object.assign(Object.create(null),{Uncategorized:'#c4b9aa'},data.genres);
    for(const name of Object.keys(genres))if(!HEX_COLOR.test(genres[name]))genres[name]='#a5a5a5';
    for(const book of books)if(book.genre&&!Object.hasOwn(genres,book.genre))genres[book.genre]='#a5a5a5';
    bookcaseTitle=data.title.trim().slice(0,80)||"Who's Bookcase";
    themeSetting={id:data.theme==='black'?'black':'white'};
    preferences={font:Object.hasOwn(FONT_OPTIONS,data.preferences?.font)?data.preferences.font:'sans',colorMode:data.preferences?.colorMode==='cover'?'cover':'genre'};
    currentLanguage=data.language==='ko'?'ko':'en';
    // 저장소 메소드: 계정 인증 정보와 도서 검색 키를 제외하고 앱 데이터만 갱신합니다.
    localStorage.setItem(STORAGE_KEY,JSON.stringify(books));
    localStorage.setItem(GENRE_KEY,JSON.stringify(genres));
    localStorage.setItem(TITLE_KEY,bookcaseTitle);
    localStorage.setItem(THEME_KEY,JSON.stringify(themeSetting));
    localStorage.setItem(PREFERENCES_KEY,JSON.stringify(preferences));
    localStorage.setItem(LANGUAGE_KEY,currentLanguage);
    selectedId=null;deleteMode=false;
    if(currentId&&!currentBook()){currentId=null;$('detail-view').hidden=true;$('shelf-view').hidden=false;}
    applyPreferences();applyLanguage();renderOwner();renderShelf();updateDeleteUI();
    if(currentBook()&&!$('detail-view').hidden)renderDetail();
  }finally{cloud.applying=false;}
}
// 이름 있는 비동기 함수 정의: 트랜잭션을 사용하여 확인한 버전과 동일할 때만 쓰기합니다.
// 다른 기기가 먼저 변경했다면 이 요청은 실패하고 충돌을 다시 확인합니다.
// 이름 있는 함수 정의: pushCloud 기능을 필요할 때 호출할 수 있도록 독립된 실행 단위로 정의합니다.
async function pushCloud(uid,expectedRevision,payload){
  return cloud.sdk.runTransaction(cloud.db,async tx=>{
    const ref=cloudRef(uid),snap=await tx.get(ref);
    const actual=snap.exists()?snap.data().revision:0;
    if(actual!==expectedRevision)throw new Error('REVISION_CHANGED');
    if(cloud.user?.uid!==uid)throw new Error('ACCOUNT_CHANGED');
    const revision=actual+1;
    tx.set(ref,{schema:1,revision,payload,updatedAt:cloud.sdk.serverTimestamp()});
    return revision;
  });
}
// 이름 있는 함수 정의: 충돌 시 양쪽 책의 권수를 보여 주고 어떤 버전을 유지할지 묻습니다.
function showCloudConflict(uid,revision,localHash,remotePayload,localCount,remoteCount){
  cloud.conflict={uid,revision,localHash,remotePayload,localCount,remoteCount};
  setCloudStatus('cloudConflict',{local:localCount,remote:remoteCount});
}
// 이름 있는 함수 정의: 계정 문서의 변경을 감지하여 연결된 기기에서 자동 동기화합니다.
function startCloudWatch(){
  if(cloud.unwatch||!cloud.enabled||!cloud.user)return;
  const uid=cloud.user.uid;
  cloud.unwatch=cloud.sdk.onSnapshot(cloudRef(uid),snapshot=>{
    if(snapshot.metadata.hasPendingWrites||snapshot.metadata.fromCache||cloud.user?.uid!==uid)return;
    const meta=readJSON(CLOUD_META_KEY,null),revision=snapshot.exists()?snapshot.data().revision:0;
    if(meta?.revision!==revision)scheduleCloudSync();
  },()=>{if(cloud.enabled)setCloudStatus('cloudError');});
}

// 이름 있는 비동기 함수 정의: 로컬과 클라우드를 비교해 안전하게 동기화합니다.
async function syncBookcase(choice=null){
  if(!cloud.user||!cloud.ready||cloud.busy)return;
  const uid=cloud.user.uid;
  const priorConflict=cloud.conflict;
  cloud.busy=true;cloud.conflict=null;setCloudStatus('cloudWorking');
  try{
    const localPayload=snapshotPayload(),localHash=await snapshotHash(localPayload);
    // getDocFromServer(): 오프라인 캐시가 아닌 서버의 최신 문서를 읽습니다.
    const remote=await cloud.sdk.getDocFromServer(cloudRef(uid));
    if(cloud.user?.uid!==uid)return;
    const meta=readJSON(CLOUD_META_KEY,null),baseline=meta?.uid===uid?meta:null;
    const record=remote.exists()?remote.data():null;
    const remoteRevision=record?.revision||0;
    const remoteData=record?parseCloudPayload(record.payload):null;
    if(record&&(!Number.isSafeInteger(remoteRevision)||remoteRevision<1))throw new Error('INVALID_PAYLOAD');
    const remoteHash=record?await snapshotHash(canonicalJSON(remoteData)):'';
    if(cloud.user?.uid!==uid)return;
    // 원격 요청 도중 로컬 데이터가 수정되면 현재 값으로 다시 비교합니다.
    if(snapshotPayload()!==localPayload){cloud.rerun=true;return;}
    if(choice&&(!priorConflict||priorConflict.uid!==uid||priorConflict.revision!==remoteRevision||priorConflict.localHash!==localHash)){
      choice=null;setCloudStatus('cloudConflictChanged');
    }
    if(record&&remoteHash===localHash){setCloudBaseline(uid,remoteRevision,localHash);return;}
    // 최초 연결에 클라우드 데이터가 없는 경우에는 업로드 여부를 명시적으로 확인합니다.
    if(!record&&!baseline&&!choice){
      if(!confirm(t('cloudFirstUpload'))){setCloudStatus('cloudSignedIn');return;}
      choice='device';
    }
    // 기존 기준을 사용해 한쪽만 변경되었는지 확인합니다.
    const canPush=choice==='device'||(baseline&&baseline.revision===remoteRevision);
    const canPull=choice==='cloud'||(record&&baseline&&baseline.hash===localHash&&baseline.revision!==remoteRevision);
    if(canPush){
      // 충돌 해결로 원격 기록을 덮어쓸 경우 이전 클라우드 기록도 복구용으로 보관합니다.
      if(choice==='device'&&record&&priorConflict){
        try{localStorage.setItem(CLOUD_RECOVERY_KEY,record.payload);}
        catch{throw new Error('BACKUP_FAILED');}
      }
      const revision=await pushCloud(uid,remoteRevision,localPayload);
      setCloudBaseline(uid,revision,localHash);
      if(snapshotPayload()!==localPayload)cloud.rerun=true;
      return;
    }
    if(canPull&&record){
      if(editingOpen()){setCloudStatus('cloudWait');return;}
      applyCloudPayload(record.payload);
      // 정규화된 결과의 해시를 저장하여 다음 변경 비교의 기준으로 사용합니다.
      setCloudBaseline(uid,remoteRevision,await snapshotHash(snapshotPayload()));
      return;
    }
    // 조건문: 최초 기존 cloud 또는 양쪽 동시 변경은 자동 덮어쓰지 않습니다.
    if(record)showCloudConflict(uid,remoteRevision,localHash,record.payload,books.length,remoteData.books.length);
    else{
      // 클라우드 파일이 외부에서 삭제되었을 때는 임의 복원하지 않습니다.
      showCloudConflict(uid,0,localHash,null,books.length,0);
      $('use-cloud').disabled=true;
    }
  }catch(error){
    if(error.message==='REVISION_CHANGED'){cloud.rerun=true;setCloudStatus('cloudConflictChanged');}
    else setCloudStatus(error.message==='CLOUD_SIZE'?'cloudSize':error.message==='BACKUP_FAILED'?'cloudBackupFailed':'cloudError');
  }finally{
    cloud.busy=false;renderCloudUI();
    if(cloud.rerun){cloud.rerun=false;scheduleCloudSync(true);}
  }
}
// 이름 있는 함수 정의: 모든 편집 이벤트에서 호출하며 짧은 시간 안의 여러 저장을 합칩니다.
function scheduleCloudSync(force=false){
  if(cloud.applying||!cloud.user||(!cloud.enabled&&!force)||cloud.conflict)return;
  if(cloud.busy){cloud.rerun=true;return;}
  clearTimeout(cloud.timer);
  cloud.timer=setTimeout(()=>syncBookcase(),900);
}
// 클릭 이벤트 등록: 최초 연결 동의 및 즉시 동기화 요청입니다.
$('cloud-sync-now').addEventListener('click',()=>syncBookcase());
// click 이벤트 등록: use-cloud — 클릭했을 때 연결된 기능을 실행합니다.
$('use-cloud').addEventListener('click',()=>{
  if(!cloud.conflict?.remotePayload)return;
  if(confirm(t('cloudKeepCloudConfirm')))syncBookcase('cloud');
});
// click 이벤트 등록: use-device — 클릭했을 때 연결된 기능을 실행합니다.
$('use-device').addEventListener('click',()=>{
  if(cloud.conflict&&confirm(t('cloudKeepDeviceConfirm')))syncBookcase('device');
});
// 클릭 이벤트 등록: 충돌 알림을 눌러 설정에서 기록을 선택합니다.
$('cloud-alert').addEventListener('click',()=>$('open-settings').click());
// 이벤트 리스너: 탭 활성화 및 인터넷 복구 시 동기화 상태를 재확인합니다.
window.addEventListener('focus',()=>scheduleCloudSync());
// online 이벤트 등록: 해당 요소 — 네트워크가 연결되면 변경사항을 확인합니다.
window.addEventListener('online',()=>scheduleCloudSync());
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',()=>{if(cloud.status==='cloudWait')scheduleCloudSync();}));
// 클릭 이벤트 등록: 클라우드 적용 직전의 복구용 기록을 JSON으로 내려받습니다.
$('recovery-backup').addEventListener('click',()=>{
  const payload=localStorage.getItem(CLOUD_RECOVERY_KEY);if(!payload)return;
  const url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='BookCase-recovery-'+todayDate()+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

// change 이벤트 등록: 내보낸 JSON 백업을 검증 후 사용자가 확인하면 복원합니다.
$('import-backup').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  if(cloud.busy){alert(t('cloudWorking'));return;}
  try{
    if(file.size>MAX_CLOUD_BYTES)throw new Error('INVALID_PAYLOAD');
    const payload=await file.text();
    parseCloudPayload(payload);
    if(!confirm(t('importConfirm')))return;
    applyCloudPayload(payload);
    cloud.conflict=null;renderCloudUI();
    scheduleCloudSync();
    alert(t('importDone'));
  }catch{alert(t('importFailed'));}
});
