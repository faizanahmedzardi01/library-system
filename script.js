const ALL_TABS=[
  {id:'dashboard',label:'🏠 Dashboard'},
  {id:'books',    label:'📖 Books'},
  {id:'issue',    label:'📤 Issue Book'},
  {id:'issued',   label:'📋 Issued Records'},
  {id:'search',   label:'🔍 Search'},
];

let books    = JSON.parse(localStorage.getItem('lib_books')    || '[]');
let issued   = JSON.parse(localStorage.getItem('lib_issued')   || '[]');
let activity = JSON.parse(localStorage.getItem('lib_activity') || '[]');
let users    = JSON.parse(localStorage.getItem('lib_users')    || 'null');
if(!users){
  users=[{id:'u0',username:'admin',password:'admin123',role:'admin',perms:ALL_TABS.map(t=>t.id)}];
  localStorage.setItem('lib_users',JSON.stringify(users));
}
let currentUser=null, editBookId=null, editUserId=null, searchType='books', selectedBookId=null;

function save(){
  localStorage.setItem('lib_books',JSON.stringify(books));
  localStorage.setItem('lib_issued',JSON.stringify(issued));
  localStorage.setItem('lib_activity',JSON.stringify(activity));
  localStorage.setItem('lib_users',JSON.stringify(users));
}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}

/* LOGIN */
function doLogin(){
  const u=document.getElementById('loginUser').value.trim();
  const p=document.getElementById('loginPass').value;
  const found=users.find(x=>x.username===u&&x.password===p);
  if(!found){document.getElementById('loginErr').classList.add('show');return;}
  document.getElementById('loginErr').classList.remove('show');
  currentUser=found;
  document.getElementById('loginScreen').style.display='none';
  document.getElementById('appRoot').style.display='block';
  document.getElementById('userName').textContent=found.username;
  document.getElementById('userRoleLbl').textContent=found.role==='admin'?'Administrator':'Library Staff';
  document.getElementById('userAvatar').textContent=found.username[0].toUpperCase();
  document.getElementById('tab-admin').style.display=found.role==='admin'?'flex':'none';
  applyPermissions();
  updateHeader();renderDashboard();
}
function logout(){
  currentUser=null;
  document.getElementById('appRoot').style.display='none';
  document.getElementById('loginScreen').style.display='flex';
  document.getElementById('loginUser').value='';
  document.getElementById('loginPass').value='';
}
function applyPermissions(){
  const perms=currentUser.role==='admin'?ALL_TABS.map(t=>t.id):(currentUser.perms||[]);
  ALL_TABS.forEach(t=>{
    const btn=document.getElementById('tab-'+t.id);
    if(btn)btn.style.display=perms.includes(t.id)?'flex':'none';
  });
  const first=ALL_TABS.find(t=>perms.includes(t.id));
  if(first)showTab(first.id);
}

/* TABS */
function showTab(t){
  if(currentUser&&currentUser.role!=='admin'&&t!=='admin'){
    if(!(currentUser.perms||[]).includes(t)){toast('You do not have access to this tab','error');return;}
  }
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('sec-'+t).classList.add('active');
  document.getElementById('tab-'+t).classList.add('active');
  if(t==='books')renderBooks();
  if(t==='issued')renderIssued();
  if(t==='issue')initIssueTab();
  if(t==='dashboard')renderDashboard();
  if(t==='admin')renderUsers();
}

/* TOAST */
function toast(msg,type=''){
  const wrap=document.getElementById('toastWrap');
  const el=document.createElement('div');
  el.className='toast '+type;
  el.innerHTML=(type==='success'?'✅ ':type==='error'?'❌ ':'ℹ️ ')+msg;
  wrap.appendChild(el);setTimeout(()=>el.remove(),3000);
}

/* CLOSE MODAL */
function closeModal(id){document.getElementById(id).classList.remove('open');}

/* BOOK MODAL */
function openAddBook(){
  editBookId=null;
  document.getElementById('bookModalTitle').textContent='Add New Book';
  ['bTitle','bAuthor','bIsbn','bPublisher'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('bCopies').value=1;document.getElementById('bYear').value='';
  document.getElementById('bookModal').classList.add('open');
}
function openEditBook(id){
  const b=books.find(x=>x.id===id);if(!b)return;
  editBookId=id;
  document.getElementById('bookModalTitle').textContent='Edit Book';
  document.getElementById('bTitle').value=b.title;document.getElementById('bAuthor').value=b.author;
  document.getElementById('bIsbn').value=b.isbn;document.getElementById('bGenre').value=b.genre;
  document.getElementById('bCopies').value=b.copies;document.getElementById('bYear').value=b.year||'';
  document.getElementById('bPublisher').value=b.publisher||'';
  document.getElementById('bookModal').classList.add('open');
}
function saveBook(){
  const title=document.getElementById('bTitle').value.trim();
  const author=document.getElementById('bAuthor').value.trim();
  if(!title||!author){toast('Title and Author are required','error');return;}
  const copies=parseInt(document.getElementById('bCopies').value)||1;
  if(editBookId){
    const b=books.find(x=>x.id===editBookId);
    const ic=issued.filter(x=>x.bookId===editBookId&&x.status==='issued').length;
    if(copies<ic){toast(`Can't set copies below issued count (${ic})`,'error');return;}
    b.title=title;b.author=author;b.isbn=document.getElementById('bIsbn').value.trim();
    b.genre=document.getElementById('bGenre').value;b.copies=copies;
    b.year=document.getElementById('bYear').value;b.publisher=document.getElementById('bPublisher').value.trim();
    b.available=copies-ic;toast('Book updated!','success');
  } else {
    books.push({id:uid(),title,author,isbn:document.getElementById('bIsbn').value.trim(),
      genre:document.getElementById('bGenre').value,copies,available:copies,
      year:document.getElementById('bYear').value,publisher:document.getElementById('bPublisher').value.trim(),
      addedOn:new Date().toLocaleDateString()});
    addActivity('book','Added: '+title,'📗');toast('Book added!','success');
  }
  save();closeModal('bookModal');renderBooks();updateHeader();renderDashboard();
}
function deleteBook(id){
  if(issued.filter(x=>x.bookId===id&&x.status==='issued').length){toast('Cannot delete — has active issues','error');return;}
  if(!confirm('Delete this book?'))return;
  books=books.filter(x=>x.id!==id);save();renderBooks();updateHeader();renderDashboard();toast('Book deleted');
}

/* RENDER BOOKS */
function renderBooks(){
  const q=(document.getElementById('bookSearch').value||'').toLowerCase();
  const list=document.getElementById('bookList');
  const f=books.filter(b=>b.title.toLowerCase().includes(q)||b.author.toLowerCase().includes(q)||b.isbn.toLowerCase().includes(q));
  if(!f.length){list.innerHTML='<div class="tbl-empty"><span class="tbl-empty-icon">📚</span>No books found</div>';return;}
  list.innerHTML=f.map(b=>{
    const bc=b.available<=0?'badge-none':b.available<b.copies?'badge-issued':'badge-avail';
    return`<div class="tbl-row book-grid">
      <div><div style="font-size:13px;font-weight:500">${b.title}</div><div style="font-size:11px;color:var(--text2)">${b.author}</div></div>
      <div style="font-family:'DM Mono',monospace;font-size:12px;color:var(--text3)">${b.isbn||'—'}</div>
      <div><span style="font-size:12px;background:var(--purple-glow);color:var(--purple);padding:2px 9px;border-radius:20px;font-weight:500">${b.genre}</span></div>
      <div style="font-family:'DM Mono',monospace;font-size:13px;text-align:center">${b.copies}</div>
      <div><span class="badge ${bc}">${b.available<=0?'None':b.available+' left'}</span></div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-sm btn-outline" onclick="openEditBook('${b.id}')">✏️</button>
        <button class="btn btn-sm btn-red" onclick="deleteBook('${b.id}')">🗑</button>
      </div>
    </div>`;
  }).join('');
}

/* ISSUE TAB */
function initIssueTab(){
  const today=new Date();
  document.getElementById('issueDate').valueAsDate=today;
  const due=new Date();due.setDate(due.getDate()+14);
  document.getElementById('returnDate').valueAsDate=due;
  clearSel();document.getElementById('bookSearchIssue').value='';renderBDD('');
}
function openBDD(){renderBDD((document.getElementById('bookSearchIssue').value||'').toLowerCase());document.getElementById('bookDrop').classList.add('open');}
function filterBDD(){const q=(document.getElementById('bookSearchIssue').value||'').toLowerCase();renderBDD(q);document.getElementById('bookDrop').classList.add('open');}
function renderBDD(q){
  const dd=document.getElementById('bookDrop');
  const avail=books.filter(b=>b.available>0);
  const f=q?avail.filter(b=>b.title.toLowerCase().includes(q)||b.author.toLowerCase().includes(q)||b.genre.toLowerCase().includes(q)||b.isbn.toLowerCase().includes(q)):avail;
  if(!f.length){dd.innerHTML=`<div class="bdo empty-opt">${q?'No available books match "'+q+'"':'No available books in catalog'}</div>`;return;}
  dd.innerHTML=f.map(b=>`<div class="bdo" onclick="selectBook('${b.id}')">
    <span class="bdo-badge">${b.available} avail.</span>
    <div class="bdo-title">${b.title}</div>
    <div class="bdo-meta">${b.author} · ${b.genre}${b.isbn?' · ISBN: '+b.isbn:''}</div>
  </div>`).join('');
}
function selectBook(id){
  const b=books.find(x=>x.id===id);if(!b)return;
  selectedBookId=id;
  document.getElementById('issueBookId').value=id;
  document.getElementById('bookSearchIssue').value=b.title;
  document.getElementById('bookDrop').classList.remove('open');
  document.getElementById('selTitle').textContent=b.title;
  document.getElementById('selMeta').textContent=b.author+' · '+b.genre+' · '+b.available+' copy(ies) available';
  document.getElementById('selCard').classList.add('show');
}
function clearSel(){
  selectedBookId=null;
  document.getElementById('issueBookId').value='';
  document.getElementById('bookSearchIssue').value='';
  document.getElementById('selCard').classList.remove('show');
  document.getElementById('bookDrop').classList.remove('open');
}
document.addEventListener('click',function(e){if(!e.target.closest('.bsw'))document.getElementById('bookDrop').classList.remove('open');});

/* ISSUE */
function issueBook(){
  const name=document.getElementById('studentName').value.trim();
  const usn=document.getElementById('studentUsn').value.trim();
  const bookId=document.getElementById('issueBookId').value;
  const iDate=document.getElementById('issueDate').value;
  const rDate=document.getElementById('returnDate').value;
  if(!name||!usn||!bookId||!iDate||!rDate){toast('Please fill all fields and select a book','error');return;}
  if(rDate<=iDate){toast('Return date must be after issue date','error');return;}
  const book=books.find(b=>b.id===bookId);
  if(!book||book.available<=0){toast('Book not available','error');return;}
  if(issued.find(i=>i.usn===usn&&i.bookId===bookId&&i.status==='issued')){toast('Student already has this book','error');return;}
  issued.push({id:uid(),studentName:name,usn,bookId,bookTitle:book.title,bookAuthor:book.author,issueDate:iDate,returnDate:rDate,status:'issued'});
  book.available--;
  addActivity('issue',`Issued "${book.title}" to ${name}`,'📤');
  save();updateHeader();renderDashboard();
  toast(`"${book.title}" issued to ${name}!`,'success');
  document.getElementById('studentName').value='';
  document.getElementById('studentUsn').value='';
  initIssueTab();
}

/* RETURN */
function returnBook(id){
  const rec=issued.find(i=>i.id===id);if(!rec)return;
  rec.status='returned';rec.returnedOn=new Date().toLocaleDateString();
  const book=books.find(b=>b.id===rec.bookId);if(book)book.available++;
  addActivity('return',`Returned "${rec.bookTitle}" by ${rec.studentName}`,'✅');
  save();renderIssued();updateHeader();renderDashboard();
  toast(`"${rec.bookTitle}" returned!`,'success');
}

/* RENDER ISSUED */
function renderIssued(){
  const q=(document.getElementById('issuedSearch').value||'').toLowerCase();
  const list=document.getElementById('issuedList');
  const today=new Date().toISOString().slice(0,10);
  const recs=issued.filter(i=>i.status==='issued').filter(i=>i.studentName.toLowerCase().includes(q)||i.usn.toLowerCase().includes(q)||i.bookTitle.toLowerCase().includes(q));
  if(!recs.length){list.innerHTML='<div class="tbl-empty"><span class="tbl-empty-icon">📋</span>No active issued records</div>';return;}
  list.innerHTML=recs.map(i=>{
    const od=i.returnDate<today;
    return`<div class="tbl-row issue-grid">
      <div><div style="font-size:13px;font-weight:500">${i.studentName}</div><div style="font-size:11px;font-family:'DM Mono',monospace;color:var(--text2)">${i.usn}</div></div>
      <div><div style="font-size:13px;font-weight:500">${i.bookTitle}</div><div style="font-size:11px;color:var(--text3)">${i.bookAuthor}</div></div>
      <div style="font-family:'DM Mono',monospace;font-size:12px">${i.issueDate}</div>
      <div style="font-family:'DM Mono',monospace;font-size:12px;color:${od?'var(--red)':'inherit'}">${i.returnDate}</div>
      <div>${od?'<span class="badge badge-over">⚠ Overdue</span>':'<span class="badge badge-issued">Issued</span>'}</div>
      <div><button class="btn btn-sm btn-green" onclick="returnBook('${i.id}')">↩ Return</button></div>
    </div>`;
  }).join('');
}

/* DASHBOARD */
function renderDashboard(){
  const today=new Date().toISOString().slice(0,10);
  const tc=books.reduce((s,b)=>s+b.copies,0);
  const av=books.reduce((s,b)=>s+b.available,0);
  const ic=issued.filter(i=>i.status==='issued').length;
  const od=issued.filter(i=>i.status==='issued'&&i.returnDate<today).length;
  document.getElementById('dTotalBooks').textContent=books.length;
  document.getElementById('dTotalCopies').textContent=tc+' total copies';
  document.getElementById('dAvailable').textContent=av;
  document.getElementById('dIssued').textContent=ic;
  document.getElementById('dOverdue').textContent=od;
  const ra=document.getElementById('recentActivity');
  ra.innerHTML=activity.length?[...activity].reverse().slice(0,6).map(a=>`<div class="recent-item"><div class="ri-icon ri-${a.type}">${a.icon}</div><div class="ri-info"><div class="ri-name">${a.text}</div><div class="ri-meta">${a.time}</div></div></div>`).join(''):'<div class="tbl-empty"><span class="tbl-empty-icon">🕐</span>No activity yet</div>';
  const odR=issued.filter(i=>i.status==='issued'&&i.returnDate<today);
  document.getElementById('overdueList').innerHTML=odR.length?odR.map(i=>`<div class="recent-item"><div class="ri-icon ri-issue">⚠️</div><div class="ri-info"><div class="ri-name">${i.bookTitle}</div><div class="ri-meta">${i.studentName} · ${i.usn}</div></div><div class="ri-time" style="color:var(--red)">Due ${i.returnDate}</div></div>`).join(''):'<div class="tbl-empty"><span class="tbl-empty-icon">🎉</span>No overdue books</div>';
}
function addActivity(type,text,icon){activity.push({type,text,icon,time:new Date().toLocaleString()});if(activity.length>50)activity.shift();}
function updateHeader(){
  const ic=issued.filter(i=>i.status==='issued').length;
  const av=books.reduce((s,b)=>s+b.available,0);
  document.getElementById('hTotalBooks').textContent=books.length;
  document.getElementById('hIssued').textContent=ic;
  document.getElementById('hAvail').textContent=av;
}

/* SEARCH */
function setSearchType(t){
  searchType=t;
  document.getElementById('sTypeBooks').style.cssText=t==='books'?'border-color:var(--amber);color:var(--text);':'';
  document.getElementById('sTypeStudents').style.cssText=t==='students'?'border-color:var(--amber);color:var(--text);':'';
  doSearch();
}
function doSearch(){
  const q=document.getElementById('globalSearch').value.toLowerCase().trim();
  const res=document.getElementById('searchResults');
  if(!q){res.innerHTML='<div class="tbl-empty"><span class="tbl-empty-icon">🔍</span>Start typing to search</div>';return;}
  if(searchType==='books'){
    const hits=books.filter(b=>b.title.toLowerCase().includes(q)||b.author.toLowerCase().includes(q)||b.isbn.toLowerCase().includes(q)||b.genre.toLowerCase().includes(q));
    if(!hits.length){res.innerHTML='<div class="tbl-empty"><span class="tbl-empty-icon">📚</span>No books found</div>';return;}
    res.innerHTML='<div class="tbl-wrap"><div class="tbl-head book-grid"><div>Title / Author</div><div>ISBN</div><div>Genre</div><div>Copies</div><div>Available</div><div></div></div>'+
      hits.map(b=>{const bc=b.available<=0?'badge-none':b.available<b.copies?'badge-issued':'badge-avail';
        return`<div class="tbl-row book-grid"><div><div style="font-size:13px;font-weight:500">${b.title}</div><div style="font-size:11px;color:var(--text2)">${b.author}</div></div><div style="font-family:'DM Mono',monospace;font-size:12px;color:var(--text3)">${b.isbn||'—'}</div><div><span style="font-size:12px;background:var(--purple-glow);color:var(--purple);padding:2px 9px;border-radius:20px;font-weight:500">${b.genre}</span></div><div style="font-family:'DM Mono',monospace;font-size:13px;text-align:center">${b.copies}</div><div><span class="badge ${bc}">${b.available<=0?'None':b.available+' left'}</span></div><div></div></div>`;
      }).join('')+'</div>';
  } else {
    const hits=issued.filter(i=>i.studentName.toLowerCase().includes(q)||i.usn.toLowerCase().includes(q));
    const st={};hits.forEach(i=>{if(!st[i.usn])st[i.usn]={name:i.studentName,usn:i.usn,records:[]};st[i.usn].records.push(i);});
    const arr=Object.values(st);
    if(!arr.length){res.innerHTML='<div class="tbl-empty"><span class="tbl-empty-icon">🧑‍🎓</span>No students found</div>';return;}
    res.innerHTML=arr.map(s=>{const ac=s.records.filter(r=>r.status==='issued').length;
      return`<div class="card" style="margin-bottom:12px;"><div class="card-head"><div><div class="card-title">${s.name}</div><div style="font-size:12px;color:var(--text2);font-family:'DM Mono',monospace">${s.usn}</div></div><span class="badge ${ac?'badge-issued':'badge-avail'}">${ac} book${ac!==1?'s':''} issued</span></div><div class="card-body" style="padding:.75rem 1.25rem;">${s.records.map(r=>`<div class="recent-item" style="padding:8px 0;"><div class="ri-icon ri-${r.status==='issued'?'issue':'return'}">${r.status==='issued'?'📤':'✅'}</div><div class="ri-info"><div class="ri-name">${r.bookTitle}</div><div class="ri-meta">Due: ${r.returnDate} · ${r.status==='issued'?'Active':'Returned '+r.returnedOn}</div></div></div>`).join('')}</div></div>`;
    }).join('');
  }
}

/* ADMIN: USERS */
function renderUsers(){
  const list=document.getElementById('userList');
  list.innerHTML=users.map(u=>{
    const isMe=u.id===currentUser.id;
    const permHtml=u.role==='admin'?'<span style="font-size:12px;color:var(--red);font-weight:600;">Full Access</span>':
      (u.perms&&u.perms.length?u.perms.map(p=>{const t=ALL_TABS.find(x=>x.id===p);return t?`<span style="display:inline-flex;align-items:center;font-size:11px;background:var(--bg3);border:1px solid var(--border);border-radius:20px;padding:2px 10px;margin:2px;color:var(--text2);font-weight:500;">${t.label}</span>`:''}).join(''):
      '<span style="font-size:12px;color:var(--text3)">No access</span>');
    return`<div class="tbl-row user-grid">
      <div><div style="font-size:13px;font-weight:500">${u.username}${isMe?' <span style="font-size:10px;background:rgba(201,146,42,.15);color:var(--amber);padding:1px 8px;border-radius:20px;font-family:\'DM Mono\',monospace;">you</span>':''}</div></div>
      <div><span class="badge ${u.role==='admin'?'badge-admin':'badge-staff'}">${u.role==='admin'?'⭐ Admin':'👤 Staff'}</span></div>
      <div style="display:flex;flex-wrap:wrap;gap:3px;align-items:center;">${permHtml}</div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-sm btn-outline" onclick="openEditUser('${u.id}')">✏️</button>
        ${isMe?'<span style="font-size:11px;color:var(--text3);padding:4px 8px;">—</span>':`<button class="btn btn-sm btn-red" onclick="deleteUser('${u.id}')">🗑</button>`}
      </div>
    </div>`;
  }).join('');
}

function openAddUser(){
  editUserId=null;
  document.getElementById('userModalTitle').textContent='Add New User';
  document.getElementById('uUsername').value='';
  document.getElementById('uPass').value='';document.getElementById('uPass2').value='';
  document.getElementById('uRole').value='staff';
  buildPermGrid([]);
  document.getElementById('permGroup').style.display='block';
  document.getElementById('userModal').classList.add('open');
}
function openEditUser(id){
  const u=users.find(x=>x.id===id);if(!u)return;
  editUserId=id;
  document.getElementById('userModalTitle').textContent='Edit User: '+u.username;
  document.getElementById('uUsername').value=u.username;
  document.getElementById('uPass').value='';document.getElementById('uPass2').value='';
  document.getElementById('uRole').value=u.role;
  buildPermGrid(u.perms||[]);
  document.getElementById('permGroup').style.display=u.role==='admin'?'none':'block';
  document.getElementById('userModal').classList.add('open');
}
function onRoleChange(){
  document.getElementById('permGroup').style.display=document.getElementById('uRole').value==='admin'?'none':'block';
}
function buildPermGrid(selected){
  document.getElementById('permGrid').innerHTML=ALL_TABS.map(t=>`
    <label class="perm-chip">
      <input type="checkbox" value="${t.id}" ${selected.includes(t.id)?'checked':''}> ${t.label}
    </label>`).join('');
}
function getPerms(){return[...document.querySelectorAll('#permGrid input:checked')].map(x=>x.value);}

function saveUser(){
  const uname=document.getElementById('uUsername').value.trim();
  const pass=document.getElementById('uPass').value;
  const pass2=document.getElementById('uPass2').value;
  const role=document.getElementById('uRole').value;
  if(!uname){toast('Username is required','error');return;}
  if(users.find(u=>u.username===uname&&u.id!==editUserId)){toast('Username already taken','error');return;}
  const perms=role==='admin'?ALL_TABS.map(t=>t.id):getPerms();
  if(editUserId){
    const u=users.find(x=>x.id===editUserId);
    if(pass){if(pass!==pass2){toast('Passwords do not match','error');return;}u.password=pass;}
    u.username=uname;u.role=role;u.perms=perms;
    if(u.id===currentUser.id){
      currentUser=u;
      document.getElementById('userName').textContent=u.username;
      document.getElementById('userRoleLbl').textContent=u.role==='admin'?'Administrator':'Library Staff';
      document.getElementById('userAvatar').textContent=u.username[0].toUpperCase();
    }
    toast('User updated!','success');
  } else {
    if(!pass){toast('Password is required','error');return;}
    if(pass!==pass2){toast('Passwords do not match','error');return;}
    users.push({id:uid(),username:uname,password:pass,role,perms});
    toast('User "'+uname+'" added!','success');
  }
  save();closeModal('userModal');renderUsers();
}
function deleteUser(id){
  if(id===currentUser.id){toast('Cannot delete your own account','error');return;}
  if(!confirm('Delete this user?'))return;
  users=users.filter(u=>u.id!==id);save();renderUsers();toast('User deleted');
}

document.getElementById('bookModal').addEventListener('click',function(e){if(e.target===this)closeModal('bookModal');});
document.getElementById('userModal').addEventListener('click',function(e){if(e.target===this)closeModal('userModal');});
