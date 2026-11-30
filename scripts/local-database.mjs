import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const state=path.join(root,'.wrangler','state');
const directory=path.join(state,'v3','d1','miniflare-D1DatabaseObject');
fs.mkdirSync(path.join(root,'.sites-runtime'),{recursive:true});
let files=fs.existsSync(directory)?fs.readdirSync(directory).filter(f=>f.endsWith('.sqlite')&&f!=='metadata.sqlite'):[];
if(!files.length){
 const config=path.join(root,'.sites-runtime','local-db.wrangler.json');fs.writeFileSync(config,JSON.stringify({name:'cartlyst-local',compatibility_date:'2026-05-15',d1_databases:[{binding:'DB',database_name:'site-creator-d1',database_id:'00000000-0000-4000-8000-000000000000'}]}));
 const result=spawnSync(process.execPath,[path.join(root,'node_modules','wrangler','bin','wrangler.js'),'d1','execute','DB','--local','--config',config,'--persist-to',state,'--command','SELECT 1'],{cwd:root,stdio:'inherit'});if(result.status!==0)throw new Error('Could not initialize the local database');
 files=fs.readdirSync(directory).filter(f=>f.endsWith('.sqlite')&&f!=='metadata.sqlite');
}
if(files.length!==1)throw new Error('Multiple local databases found; refusing to change existing data.');
const db=new DatabaseSync(path.join(directory,files[0]));
try{
 const exists=name=>!!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
 const migrations=fs.readdirSync(path.join(root,'drizzle')).filter(f=>f.endsWith('.sql')).sort();
 const pending=migrations.filter(f=>!exists('_cartlyst_local_migrations')||!db.prepare('SELECT name FROM _cartlyst_local_migrations WHERE name=?').get(f));
 if(pending.length&&exists('stores')){const backups=path.join(root,'.wrangler','backups');fs.mkdirSync(backups,{recursive:true});const backup=path.join(backups,'cartlyst-'+Date.now()+'.sqlite');db.prepare('VACUUM INTO ?').run(backup);console.log('Existing store database backed up.');}
 db.exec('CREATE TABLE IF NOT EXISTS _cartlyst_local_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
 // Earlier previews applied the original schema directly through Wrangler.
 if(exists('stores')&&exists('products')&&exists('imports')&&migrations[0])db.prepare('INSERT OR IGNORE INTO _cartlyst_local_migrations VALUES (?,?)').run(migrations[0],new Date().toISOString());
 for(const file of migrations){if(db.prepare('SELECT name FROM _cartlyst_local_migrations WHERE name=?').get(file))continue;db.exec('BEGIN');try{db.exec(fs.readFileSync(path.join(root,'drizzle',file),'utf8'));db.prepare('INSERT INTO _cartlyst_local_migrations VALUES (?,?)').run(file,new Date().toISOString());db.exec('COMMIT');console.log('Applied local migration: '+file);}catch(e){db.exec('ROLLBACK');throw e;}}
 if(process.env.CARTLYST_SEED_DEMO==='1'){
  const now=new Date().toISOString();
  db.prepare(`INSERT INTO stores(id,name,retailer,city,address,phone,owner_hash,owner_identity,created_at,updated_at)
   VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(
    '04449409-c072-450e-afc4-d9e6b28c2d9b','Reliance Digital Andheri','Reliance Digital','Andheri','Railway station','','','cartlyst:demo',now,now);
 }
 console.log('Persistent local database ready: .wrangler/state');
}finally{db.close();}

