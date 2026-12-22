import sqlite3,json,webbrowser,sys
from pathlib import Path
from contextlib import closing
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
DB=ROOT/'data'/'fpk.db'
FIELDS={'prov':('provinces','kode','Provinsi','fpk_status pergub_no sk_gub_no sk_ref_link prov_notes prov_chair'),
        'kab':('regencies','id','Kab/Kota','fpk_status period_duration period_start_year period_end_year last_sk_no chairperson_name doc_archive_ref')}
def connect():
    db=sqlite3.connect(DB.as_uri()+'?mode=rw',uri=True,timeout=10)
    db.row_factory=sqlite3.Row
    db.execute('pragma foreign_keys=on')
    return db
def process(req):
    with closing(connect()) as db, db:
        def rows(sql,args=()):return list(map(dict,db.execute(sql,args)))
        def log(scope,name,detail):
            db.execute('insert into audit_logs(scope,target_name,detail) values(?,?,?)',(scope,name,detail))
        a=req['action']
        if a=='data':
            return dict(provinces=rows('select * from provinces order by kode'),regencies=rows('select * from regencies where deleted_at is null order by province_kode,name'))
        if a=='logs':
            scope=req['scope']
            where=' where (?="" or scope=?) and instr(lower(target_name),lower(?))>0'
            args=(scope,scope,req['q'].strip())
            return dict(total=db.execute('select count(*) from audit_logs'+where,args).fetchone()[0],logs=rows('select * from audit_logs'+where+' order by id desc limit 30 offset ?',args+(max(0,int(req['page']))*30,)))
        if a=='backup':
            log('Backup','Seluruh data','BACKUP | Ekspor JSON')
            return {}
        if a!='save' or req['aksi'] not in ('UBAH','IMPOR','RESTORE') or not 1<=len(req['items'])<=552:raise ValueError('Permintaan tidak valid')
        db.execute('begin immediate')
        for it in req['items']:
            t,k,scope,allowed=FIELDS[it['kind']]
            row=db.execute(f'select * from {t} where {k}=?',(it['id'],)).fetchone()
            if not row:raise ValueError('Wilayah tidak ditemukan')
            patch={};notes=[]
            for diff in it['diffs']:
                key=diff['field'];v=diff['value']
                if key not in allowed.split() or key in patch:raise ValueError('Kolom tidak valid')
                if v is not None:
                    if key.endswith('_year'):
                        if type(v)!=int or not 1000<=v<=9999:raise ValueError('Tahun tidak valid')
                    elif not isinstance(v,str) or len(v)>16000:raise ValueError('Teks tidak valid')
                old=str(row[key] if row[key] is not None else '').strip()
                if old!=(diff['from'] or ''):raise ValueError('Data sudah berubah. Muat ulang halaman.')
                patch[key]=v
                notes.append(f"{key}: {old or '-'} → {v if v is not None else '-'}")
            if not patch:raise ValueError('Perubahan kosong')
            sets=','.join(f'{key}=?' for key in patch)
            db.execute(f'update {t} set {sets},updated_at=CURRENT_TIMESTAMP where {k}=?',(*patch.values(),it['id']))
            log(scope,row['name'],req['aksi']+' | '+'; '.join(notes))
        n=len(req['items'])
        if req['aksi']!='UBAH':log(req['aksi'].title(),'Massal',f"{req['aksi']} | {n} data diperbarui")
        return dict(ok=n,failed=[])
import secrets,hashlib,hmac,time,threading,re
from http.cookies import SimpleCookie
sessions={}
guard=threading.Lock()
attempts=[]
def authorize(handler,req):
    action=req['action']
    with guard,closing(connect()) as db,db:
        user=db.execute('select * from local_admin').fetchone()
        if action=='status':return {'setup':user is None},200
        if action=='logout':
            sessions.pop(handler.token(),None)
            handler.new_cookie='fpk3000=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict'
            return {},200
        if action not in ('login','setup'):
            if not handler.logged_in():return {'error':'Silakan masuk kembali.'},401
            return process(req),200
        email=req['email'].strip().lower()
        pw=req['password']
        if len(email)>254 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email) or not isinstance(pw,str) or not 12<=len(pw)<=256:
            raise ValueError('Isi email yang valid dan kata sandi 12–256 karakter.')
        if (action=='setup')!=(user is None):raise ValueError('Muat ulang halaman untuk melanjutkan.')
        now=time.monotonic()
        attempts[:]=[t for t in attempts if now-t<60]
        if len(attempts)>=8:return {'error':'Tunggu satu menit lalu coba lagi.'},429
        salt=secrets.token_bytes(24) if user is None else user['salt']
        digest=hashlib.pbkdf2_hmac('sha256',pw.encode(),salt,600000)
        if user is None:
            db.execute('insert into local_admin values(1,?,?,?)',(email,salt,digest))
            db.commit()
        elif not hmac.compare_digest(user['digest'],digest) or email!=user['email']:
            attempts.append(now)
            return {'error':'Email atau kata sandi tidak sesuai.'},401
        attempts.clear()
        token=secrets.token_urlsafe(32)
        sessions.clear()
        sessions[token]=time.monotonic()+28800
        handler.new_cookie=f'fpk3000={token}; Path=/; Max-Age=28800; HttpOnly; SameSite=Strict'
        return {},200

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'web'),**kwargs)
    def token(self):
        c=SimpleCookie()
        c.load(self.headers.get('Cookie',''))
        return c['fpk3000'].value if 'fpk3000' in c else ''
    def logged_in(self):
        return sessions.get(self.token(),0)>time.monotonic()
    def end_headers(self):
        if hasattr(self,'new_cookie'):self.send_header('Set-Cookie',self.new_cookie)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"connect-src 'self'; frame-ancestors 'none'; base-uri 'self'")
        super().end_headers()
    def list_directory(self,path):self.send_error(403)
    def send_head(self):
        if self.headers.get('Host') not in self.server.allowed:return self.send_error(403)
        path=Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(ROOT/'web'):return self.send_error(403)
        if path.name in ('web','master','riwayat','infografis','peta','index.html') and not path.is_relative_to(ROOT/'web'/'login') and not self.logged_in():
            self.send_response(302);self.send_header('Location','/login/');self.end_headers();return None
        return super().send_head()
    def do_POST(self):
        if self.path!='/api/local' or self.headers.get('Host') not in self.server.allowed or self.headers.get('Origin')!='http://'+self.headers['Host'] or self.headers.get('X-FPK')!='local':return self.send_error(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=12000000:raise ValueError('Ukuran tidak valid')
            result,status=authorize(self,json.loads(self.rfile.read(n)))
        except (KeyError,TypeError,ValueError,AttributeError,sqlite3.Error,OverflowError) as e:
            result={'error':str(e)};status=400
        raw=json.dumps(result).encode()
        self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
def server(port):
    s=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    s.host='127.0.0.1:'+str(s.server_port)
    s.allowed={s.host,'localhost:'+str(s.server_port)}
    with closing(connect()) as db:
        db.execute('CREATE TABLE IF NOT EXISTS local_admin(id INTEGER PRIMARY KEY CHECK(id=1),email TEXT NOT NULL,salt BLOB NOT NULL,digest BLOB NOT NULL)')
    return s
if __name__=='__main__':
    if not DB.exists():
        from shutil import copy2
        DB.parent.mkdir(parents=True, exist_ok=True)
        copy2(ROOT/'data'/'fpk.example.db', DB)
    with closing(connect()) as db:db.execute('select count(*) from provinces')
    try:
        instance=server(3000)
    except OSError as err:
        if err.winerror not in (10013,10048):raise
        print('Port 3000 tidak tersedia. Tutup server lama untuk memakai port 3000. Memilih port lokal lain.')
        instance=server(0)
    with instance as s:
        url='http://localhost:'+str(s.server_port)+'/'
        print('FPK Nasional Lokal',url,'\nBiarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti.')
        webbrowser.open(url)
        try:s.serve_forever()
        except KeyboardInterrupt:pass
